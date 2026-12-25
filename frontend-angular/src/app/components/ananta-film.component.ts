import { Component } from '@angular/core';

@Component({
  selector: 'app-ananta-film',
  standalone: true,
  template: `
    <button class="film-open" type="button" (click)="player.showModal(); film.play()">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 2L14 8 4 14Z"/></svg>
      Ananta in 30 Sekunden
    </button>
    <dialog #player aria-label="So funktioniert Ananta" (close)="film.pause()">
      <div class="row space-between">
        <strong>So funktioniert Ananta</strong>
        <button type="button" class="secondary" (click)="player.close()">Schließen</button>
      </div>
      <video #film controls playsinline preload="none" src="assets/ananta-intro.mp4"
        aria-label="Aus einem Ziel wird ein überprüfbares Ergebnis. Musik mit eingeblendeten Erklärungen."></video>
      <details>
        <summary>Film als Text</summary>
        Du möchtest, dass eine App Entwürfe auch ohne Netz speichert. Infinity findet heraus, dass die App
        nur auf dem Server speichert. Ananta plant einen lokalen Speicher. Der Hub verteilt Aufgaben und Rechte.
        Luna prüft anhand des Testberichts, ob der Text nach dem Neustart noch da ist. Du entscheidest über die Freigabe.
      </details>
    </dialog>
  `,
  styles: [`
    .film-open { background: transparent; color: inherit; display: inline-flex; gap: .55rem;
      border: 1px solid currentColor; align-items: center; padding: 11px 16px; border-radius: 30px; font-weight: 600 }
    .film-open:hover {background: #8edbc629}
    dialog { width: min(880px, 85vw); color: var(--fg); background: var(--card-bg);
      border: 1px solid var(--border); border-radius: 18px; padding: 18px; line-height: 1.6 }
    dialog::backdrop { background: #041820dc }
    video { display: block; width: 100%; aspect-ratio: 16 / 9; margin: 14px 0; border-radius: 10px }
    summary {cursor:pointer}
  `],
})
export class AnantaFilmComponent {}
