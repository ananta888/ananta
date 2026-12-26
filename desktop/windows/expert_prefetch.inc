// Injected in llama_moe_cache::impl for the pinned Windows Vulkan build.
// Writes use the same single device queue as demand uploads. No background
// mutation of the slot maps, routing logits, weights or selected experts.
struct forecast_state {
    int32_t previous = -1, pending_layer = -1, pending_expert = -1;
    std::vector<int32_t> successor;
    size_t calls = 0, decode = 0, issued = 0, useful = 0, pause = 0;
    unsigned window = 0, correct = 0;
} forecast;

void forecast_next(ggml_backend_t backend, int32_t il, int64_t n_tokens) {
    auto & f = forecast;
    if (f.successor.empty()) {
        f.successor.assign(layers.size(), -1);
        fprintf(stderr, "TRIO_PREFETCH active\n");
    }
    if (f.pending_layer >= 0) {
        if (f.pending_layer == il && std::find(ids.begin(), ids.end(), f.pending_expert) != ids.end()) {
            ++f.useful;
            ++f.correct;
        }
        f.pending_layer = -1;
        if (++f.window == 32) {
            if (f.correct < 16) f.pause = 512;
            f.window = f.correct = 0;
        }
    }
    if (++f.calls % 128 == 0) {
        fprintf(stderr, "TRIO_STATS %zu %zu %zu %zu\n", stats_small.hits + stats_large.hits,
                stats_small.misses + stats_large.misses, f.issued, f.useful);
    }
    if (f.previous >= 0) f.successor[f.previous] = il;
    f.previous = il;
    if (f.pause) { --f.pause; return; }
    const int32_t next = f.successor[il];
    if (n_tokens <= 0 || next < 0 || next == il || cpu_share != 0 || reader) return;
    auto & target = layers[next];
    if (target.ig != layers[il].ig) return;
    auto & bank = groups[target.ig];
    auto & cache = bank.lru;
    if (cache.n_slots <= (int32_t) cache.uniq.size()) return;
    // Predict one missing expert from recent visits to the successor layer.
    // Prompt batches touch many experts. For decode require a stronger
    // history and cap speculation to one out of seven layer lookups.
    if (n_tokens == 1 && (++f.decode % 7) != 0) return;
    float best = n_tokens == 1 ? 2.5f : 1.25f;
    int32_t pick = -1;
    for (int32_t e = 0; e < cache.n_expert; ++e) {
        const auto key = cache.make_key(next, e);
        if (cache.slot_map[next][e] < cache.n_slots || cache.last_use[key] < 0 ||
            cache.clock[next] - cache.last_use[key] > 128) continue;
        const float score = cache.decayed_crf(next, key);
        if (score > best) { best = score; pick = e; }
    }
    if (pick < 0) return;
    // victim(il) excludes the demand set currently being computed. Never
    // replace a hotter expert or give speculative traffic a frequency boost.
    const int32_t slot = cache.victim(il);
    const int32_t old = cache.key_of[slot];
    if (old >= 0 && cache.decayed_crf(cache.key_layer(old), old) >= best) return;
    for (size_t i = 0; i < target.experts.size(); ++i) {
        const auto * w = target.experts[i];
        const size_t size = w->nb[2];
        ggml_backend_tensor_set_async(backend, bank.banks[i], static_cast<const uint8_t *>(w->data) + pick*size,
                                      slot*size, size);
        for (int k = 0; k < LLAMA_MOE_CACHE_SCALE_COUNT; ++k) {
            if (auto * scales = bank.scale_banks[i][k]) {
                const size_t count = bank.scale_rows[i][k];
                ggml_backend_tensor_set_async(backend, scales, target.scales[i][k].data() + pick*count,
                                              slot*count*sizeof(float), count*sizeof(float));
            }
        }
    }
    if (old >= 0) cache.slot_map[cache.key_layer(old)][cache.key_expert(old)] = cache.empty;
    else ++cache.n_filled;
    cache.key_of[slot] = cache.make_key(next, pick);
    cache.slot_map[next][pick] = slot;
    cache.move(slot, 0);
    f.pending_layer = next;
    f.pending_expert = pick;
    ++f.issued;
}
