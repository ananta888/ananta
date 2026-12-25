import { Component, HostListener, OnInit, OnDestroy, inject, computed, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { NotificationsComponent } from './components/notifications.component';
import { ToastComponent } from './components/toast.component';
import { AgentDirectoryService, usesEmbeddedAndroidHub } from './services/agent-directory.service';
import { UserAuthService } from './services/user-auth.service';
import { Subscription, distinctUntilChanged, map } from 'rxjs';
import { AsyncPipe } from '@angular/common';
import { AiAssistantComponent } from './components/ai-assistant.component';
import { BreadcrumbComponent } from './components/breadcrumb.component';
import { MobileRuntimeService } from './services/mobile-runtime.service';
import { SystemFacade } from './features/system/system.facade';
import { AppShellStateService } from './services/app-shell-state.service';
import { PythonRuntimeService } from './services/python-runtime.service';
import { WindowBridgeService } from './services/window-bridge.service';
import { SnakeOverlayService } from './services/snake-overlay.service';
import { SnakeOverlayComponent } from './components/snake-overlay.component';
import { SecurityStorageBannerComponent } from './components/security-storage-banner.component';
import { ProjectContextSwitcherComponent } from './components/project-context-switcher.component';
import type { AppNavItem } from './models/route-metadata';
import { ProjectContextService } from './services/project-context.service';
import { IdentityRegistry } from './services/identity/identity-registry';
import { ShareSessionService } from './services/share-session.service';
import { PairCompactAppSyncService } from './services/pair-compact-app-sync.service';
import { PairRemoteSnakeOverlayComponent } from './components/pair-remote-snake-overlay.component';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NotificationsComponent, ToastComponent, AsyncPipe, AiAssistantComponent, BreadcrumbComponent, SnakeOverlayComponent, PairRemoteSnakeOverlayComponent, SecurityStorageBannerComponent, ProjectContextSwitcherComponent],
  template: `
    <a class="skip-link" href="#main-content">Zum Inhalt springen</a>
    <app-security-storage-banner />
    <app-notifications />
    <app-toast />
    <header class="app-header">
      <div class="app-hrow-top">
        <!-- Links: Brand + Breadcrumbs -->
        <div class="app-hleft">
          @if (isAndroidNative && headerUser()) {
            <button class="secondary android-drawer-toggle"
              (click)="shell.toggleMobileNav()"
              [attr.aria-expanded]="shell.mobileNavOpen()"
              aria-controls="primary-navigation"
              aria-label="Menue oeffnen">☰</button>
          }
          <a class="brand-home" routerLink="/" aria-label="Ananta Startseite">
            <img src="assets/ananta.png" alt="" class="app-logo" />Ananta
          </a>
          <a
            routerLink="/pair-dev"
            class="public-pair-link"
            data-testid="public-pair-nav-link">
            Pair Dev
          </a>
          @if (headerUser()) { <app-breadcrumb /> }
        </div>
        <!-- Mitte: Nav-Gruppen -->
        @if (headerUser()) {
          @if (!isAndroidNative) {
            <nav
              id="primary-navigation"
              class="app-nav"
              [class.nav-open]="shell.mobileNavOpen()"
              aria-label="Hauptnavigation"
              (click)="onNavClick($event)">
              @for (group of navGroups(headerUser()?.role); track group.label) {
                <details class="nav-menu-group">
                  <summary>
                    <span>{{ group.label }}</span>
                    <span class="nav-count">{{ group.items.length }}</span>
                  </summary>
                  <div class="nav-menu-panel">
                    @for (item of group.items; track item.path) {
                      <a
                        [routerLink]="item.path"
                        [queryParams]="projectQueryParams(item)"
                        routerLinkActive="active"
                        [routerLinkActiveOptions]="{ exact: true }"
                        (click)="closeMobileNav()">
                        <span>{{ item.label }}</span>
                        @if (shell.mode() === 'advanced' && item.expertOnly) {
                          <span class="nav-expert-label">Experte</span>
                        }
                      </a>
                      @if (item.separatorAfter) {
                        <div class="nav-menu-separator" role="separator"></div>
                      }
                    }
                  </div>
                </details>
              }
            </nav>
          }
        }
        <!-- Rechts: User-Controls -->
        @if (headerUser()) {
          <div class="app-hright">
            <app-project-context-switcher />
            @if (!isAndroidNative) {
              <button class="secondary app-hbtn mobile-nav-toggle"
                (click)="shell.toggleMobileNav()"
                [attr.aria-expanded]="shell.mobileNavOpen()"
                aria-controls="primary-navigation"
                aria-label="Navigation">☰</button>
            }
            <button (click)="toggleDarkMode()" class="secondary app-hbtn" title="Darstellung">
              {{ shell.darkMode() ? '☀' : '🌙' }}
            </button>
            <button (click)="toggleMode()" class="secondary app-hbtn" title="Modus">
              {{ shell.mode() === 'simple' ? 'Experte' : 'Einfach' }}
            </button>
            <button (click)="snakeOverlay.toggle()" class="secondary app-hbtn snake-toggle"
              [class.snake-on]="snakeOverlay.visible$ | async" title="AI-Snake" aria-label="Schlange ein- oder ausblenden"><img width="23" height="23" src="assets/ananta.png" alt=""></button>
            <span class="app-header-user">{{ headerUser()?.sub }} ({{ headerUser()?.role }})</span>
            <button (click)="onLogout()" class="secondary app-hbtn" aria-label="Logout">Abmelden</button>
          </div>
        }
      </div>
    </header>
    @if (isAndroidNative && headerUser()) {
      <nav
        id="primary-navigation"
        class="android-fullscreen-menu"
        [class.open]="shell.mobileNavOpen()"
        aria-label="Hauptnavigation">
        @for (group of navGroups(headerUser()?.role); track group.label) {
          <details class="nav-menu-group" open>
            <summary>
              <span>{{ group.label }}</span>
              <span class="nav-count">{{ group.items.length }}</span>
            </summary>
            <div class="nav-menu-panel">
              @for (item of group.items; track item.path) {
                <a
                  [routerLink]="item.path"
                  [queryParams]="projectQueryParams(item)"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: true }"
                  (click)="closeMobileNav()">
                  <span>{{ item.label }}</span>
                  @if (shell.mode() === 'advanced' && item.expertOnly) {
                    <span class="nav-expert-label">Experte</span>
                  }
                </a>
                @if (item.separatorAfter) {
                  <div class="nav-menu-separator" role="separator"></div>
                }
              }
            </div>
          </details>
        }
      </nav>
      @if (shell.mobileNavOpen()) {
        <div class="mobile-nav-backdrop open" (click)="closeMobileNav()" aria-hidden="true"></div>
      }
    }
    @if (isAndroidNative && headerUser()) {
      <button
        type="button"
        class="android-edge-toggle"
        (click)="shell.toggleMobileNav()"
        [attr.aria-expanded]="shell.mobileNavOpen()"
        aria-controls="primary-navigation"
        [attr.aria-label]="shell.mobileNavOpen() ? 'Menue schliessen' : 'Menue oeffnen'">
        {{ shell.mobileNavOpen() ? '×' : '☰' }}
      </button>
    }
    <main id="main-content" [class.main-flush]="isFullscreenRoute" tabindex="-1">
      <router-outlet />
    </main>
    @if (headerUser() || isPublicPairRoute || publicPairRuntimePresent()) {
      <app-ai-assistant
        data-testid="assistant-feature-root"
        [pairOnly]="!headerUser() && (isPublicPairRoute || publicPairRuntimePresent())" />
    }
    @if ((snakeOverlay.visible$ | async) && headerUser()) {
      <app-snake-overlay />
    }
    @if (publicPairRuntimeState() === 'public') {
      <app-pair-remote-snake-overlay />
    }
  `,
  styles: [`
    .skip-link {
      position: fixed; left: 12px; top: 8px; transform: translateY(-160%);
      z-index: 1000; background: var(--fg); color: var(--bg);
      padding: 8px 10px; border-radius: 6px;
    }
    .skip-link:focus { transform: translateY(0); }

    /* ── Header ── */
    .app-header {
      display: flex; flex-direction: column; gap: 0;
      border-bottom: 1px solid var(--border);
      position: sticky; top: 0; background: var(--header-bg);
      backdrop-filter: blur(6px); z-index: 200;
    }
    .app-hrow-top {
      display: flex; align-items: center; gap: 8px;
      padding: 4px 12px; min-height: 38px; flex-shrink: 0;
    }
    .app-hleft {
      flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0;
    }
    .app-hright {
      flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 5px; flex-shrink: 0;
    }
    .app-logo { height: 28px; width: 28px; object-fit: contain; flex-shrink: 0; border-radius: 4px; }
    .public-pair-link {
      flex: 0 0 auto; padding: 4px 7px; border: 1px solid var(--border); border-radius: 6px;
      color: var(--fg); background: var(--card-bg); font-size: 11px; font-weight: 600;
      line-height: 1.2; text-decoration: none; white-space: nowrap;
    }
    .public-pair-link:hover, .public-pair-link:focus-visible {
      border-color: var(--accent); color: var(--accent);
    }
    .app-hspace { flex: 1; }
    .app-hbtn { padding: 3px 7px !important; font-size: 11px !important; white-space: nowrap; }
    .app-header-user { font-size: 11px; color: var(--muted); white-space: nowrap; }
    .mobile-nav-toggle { display: none; }
    .android-drawer-toggle { min-width: 28px; height: 28px; padding: 0; line-height: 1; border-radius: 6px; font-size: 14px; }

    /* ── Nav groups (in der Mitte der Top-Zeile) ── */
    .app-nav {
      display: flex; align-items: center; gap: 5px; flex-wrap: nowrap;
      flex-shrink: 0;
    }
    .nav-menu-group { position: relative; }
    .nav-menu-group summary {
      display: flex; align-items: center; gap: 5px; min-height: 26px;
      padding: 3px 8px; border: 1px solid var(--border); border-radius: 6px;
      background: var(--card-bg); color: var(--fg); cursor: pointer;
      font-size: 12px; font-weight: 600; list-style: none; user-select: none; white-space: nowrap;
    }
    .nav-menu-group summary::-webkit-details-marker { display: none; }
    .nav-menu-group summary::after { content: '▾'; color: var(--muted); font-size: 10px; }
    .nav-menu-group[open] summary { border-color: var(--accent); }
    .nav-count {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 16px; height: 16px; border-radius: 999px;
      background: color-mix(in srgb, var(--accent) 16%, transparent);
      color: var(--fg); font-size: 9px; font-weight: 700;
    }
    .nav-menu-panel {
      display: flex; flex-direction: column; gap: 2px;
      min-width: 200px; padding: 5px; border: 1px solid var(--border);
      border-radius: 7px; background: var(--card-bg); box-shadow: 0 12px 28px rgba(0,0,0,0.2);
      position: absolute; top: calc(100% + 4px); left: 0; z-index: 100;
    }
    .nav-menu-panel a {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 6px 8px; border-radius: 5px; color: var(--fg);
      text-decoration: none; font-size: 12px;
    }
    .nav-menu-panel a:hover, .nav-menu-panel a.active { background: color-mix(in srgb, var(--accent) 14%, transparent); }
    .nav-menu-separator { height: 1px; margin: 4px 6px; background: var(--border); }
    .nav-expert-label { flex: 0 0 auto; font-size: 9px; color: var(--muted); }

    /* ── Android nav (unchanged) ── */
    .android-fullscreen-menu {
      display: flex; position: fixed; inset: 0; transform: translateX(-108%);
      transition: transform 180ms ease; z-index: 20020; background: var(--card-bg);
      padding: 64px 14px 18px; overflow-y: auto; flex-direction: column;
      align-items: stretch; gap: 10px; pointer-events: none;
    }
    .android-fullscreen-menu.open { transform: translateX(0); pointer-events: auto; }
    .android-fullscreen-menu .nav-menu-group { position: static; }
    .android-fullscreen-menu .nav-menu-panel { margin-top: 6px; box-shadow: none; min-width: 0; }
    .nav-menu-group { position: relative; }
    .nav-menu-group summary {
      display: flex; align-items: center; gap: 7px; min-height: 32px;
      padding: 5px 10px; border: 1px solid var(--border); border-radius: 8px;
      background: var(--card-bg); color: var(--fg); cursor: pointer;
      font-size: 13px; font-weight: 600; list-style: none; user-select: none;
    }
    .nav-menu-group summary::-webkit-details-marker { display: none; }
    .nav-menu-group summary::after { content: '▾'; color: var(--muted); font-size: 11px; }
    .nav-count {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 18px; height: 18px; border-radius: 999px;
      background: color-mix(in srgb, var(--accent) 16%, transparent);
      color: var(--fg); font-size: 10px; font-weight: 700;
    }
    .nav-menu-panel {
      display: flex; flex-direction: column; gap: 3px;
      min-width: 220px; padding: 7px; border: 1px solid var(--border);
      border-radius: 8px; background: var(--card-bg); box-shadow: 0 14px 32px rgba(0,0,0,0.22);
    }
    .nav-menu-panel a {
      display: flex; align-items: center; gap: 12px; padding: 8px 9px;
      border-radius: 6px; color: var(--fg); text-decoration: none; font-size: 13px;
    }
    .nav-menu-panel a:hover, .nav-menu-panel a.active { background: color-mix(in srgb, var(--accent) 14%, transparent); }
    .mobile-nav-backdrop { display: none; }
    .android-edge-toggle {
      position: fixed; left: 0; top: 50%; transform: translateY(-50%);
      z-index: 20030; min-width: 28px; height: 52px;
      border-top-right-radius: 8px; border-bottom-right-radius: 8px;
      border-top-left-radius: 0; border-bottom-left-radius: 0;
      border: 1px solid var(--border); border-left: none;
      background: var(--accent); color: #fff; font-size: 14px; font-weight: 700; line-height: 1; padding: 0 8px;
    }
    .snake-toggle { transition: box-shadow 0.2s; }
    .snake-toggle.snake-on { box-shadow: 0 0 6px 1px #3affaa44; outline: 1px solid #3affaa88; }

    @media (max-width: 900px) {
      .mobile-nav-toggle { display: inline-flex !important; }
      .app-nav { display: none; }
      .app-nav.nav-open {
        display: flex; flex-direction: column; align-items: stretch;
        position: absolute; top: 100%; left: 0; right: 0;
        background: var(--header-bg); border-bottom: 1px solid var(--border);
        padding: 6px 12px; gap: 4px; z-index: 300;
        max-height: calc(100vh - 96px);
        max-height: calc(100dvh - 96px);
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      .app-nav.nav-open .nav-menu-group { position: static; }
      .app-nav.nav-open .nav-menu-panel { position: static; margin-top: 4px; box-shadow: none; min-width: 0; }
      .mobile-nav-backdrop.open { display: block; position: fixed; inset: 0; z-index: 20010; background: rgba(2,6,23,0.35); }
      main { padding-bottom: 84px; }
    }
    @media (max-width: 480px) {
      .app-hrow-top { flex-wrap: wrap; padding-inline: 6px; }
      .app-hleft { flex: 1 1 100%; }
      .app-hright {
        flex: 1 1 100%; min-width: 0; flex-shrink: 1;
        flex-wrap: wrap; justify-content: flex-end;
      }
    }
    @media (min-width: 901px) { .android-edge-toggle { display: none; } }
    .brand-home { display:inline-flex; align-items:center; gap:9px; font-size:23px; font-weight:750;
      letter-spacing:-.9px; color:var(--fg); text-decoration:none }
    .app-logo {width:41px;height:41px}
    .app-hrow-top {min-height:60px;padding:4px clamp(14px,3vw,54px);flex-wrap:wrap;column-gap:18px}
    .app-hleft {flex:1 1 auto;gap:18px;flex-wrap:wrap}
    .app-hright {flex:0 1 auto;flex-wrap:wrap}
    .app-hbtn {padding:6px 9px!important;font-size:12px!important;min-height:34px}
    .snake-toggle img {display:block}
    .app-nav:not(.nav-open) {order:3;flex:1 0 100%;border-top:1px solid var(--border);padding:5px 0 2px;flex-wrap:wrap}
    .nav-menu-group summary,.public-pair-link {background:none;border-color:transparent;font-size:13px}
    .nav-menu-group summary:hover,.public-pair-link:hover {background:var(--surface-soft)}
    .nav-menu-group[open] summary {background:var(--surface-soft);color:var(--accent)}
    .nav-menu-panel {border-radius:14px;max-height:60dvh;overflow:auto}
    .nav-menu-group:last-child .nav-menu-panel {left:auto;right:0}
    @media(max-width:900px){
      .app-hrow-top {padding-block:8px}
      .app-hright {justify-content:flex-start;max-width:100%}
      .app-header-user {display:none}
      .app-hleft {gap:6px}
      .app-logo {width:32px;height:32px}
    }
  `]
})
export class AppComponent implements OnInit, OnDestroy {
  private dir = inject(AgentDirectoryService);
  auth = inject(UserAuthService);
  private router = inject(Router);
  mobile = inject(MobileRuntimeService);
  private system = inject(SystemFacade);
  shell = inject(AppShellStateService);
  readonly snakeOverlay = inject(SnakeOverlayService);
  private pythonRuntime = inject(PythonRuntimeService);
  readonly bridge = inject(WindowBridgeService);
  readonly projectContext = inject(ProjectContextService);
  private readonly identities = inject(IdentityRegistry);
  private readonly shares = inject(ShareSessionService);
  private readonly compactPairSync = inject(PairCompactAppSyncService);

  private readonly subscriptions = new Subscription();
  private touchStartX = 0;
  private touchStartY = 0;
  private trackingOpenSwipe = false;
  private trackingCloseSwipe = false;
  private readonly swipeEdgeWidthPx = 28;
  private readonly swipeTriggerPx = 72;
  private readonly verticalTolerancePx = 44;

  // Validated Hub identity and payload remain separate from the OIDC/Pair sphere.
  private readonly hubIdentity = toSignal(this.identities.hub.snapshot$, {
    initialValue: this.identities.hub.current,
  });
  readonly headerUser = computed(() => {
    const identity = this.hubIdentity();
    if (identity.status !== 'ready') return null;
    const user = this.auth.decodeTokenPayload(identity.token ?? null);
    if (user && typeof user === 'object') {
      const u = user as Record<string, unknown>;
      const sub = String(u['sub'] || u['username'] || u['preferred_username'] || '').trim() || 'angemeldet';
      const role = String(u['role'] || '').trim() || 'user';
      return { sub, role };
    }
    return { sub: identity.subject || 'angemeldet', role: 'user' };
  });
  readonly publicPairRuntimeState = toSignal(this.shares.publicPairRuntimeState$, {
    initialValue: this.shares.publicPairRuntimeState$.value,
  });
  readonly publicPairRuntimePresent = computed(() => {
    this.publicPairRuntimeState();
    return this.shares.hasPublicPairRuntime;
  });

get isAndroidNative(): boolean {
    return this.mobile.isNative && Capacitor.getPlatform() === 'android';
  }

  ngOnInit() {
    this.shell.init();
    this.compactPairSync.start();
    void this.bridge.initFromUrlParams().then(() => this._applyTuiAuthIfPresent());
    void this.bootstrapEmbeddedRuntime();
    this.subscriptions.add(this.identities.hub.snapshot$.pipe(
      map((identity) => identity.status === 'ready'),
      distinctUntilChanged(),
    ).subscribe((ready) => {
      if (ready) {
        this.startEventStream();
      } else {
        this.system.disconnectSystemEvents();
      }
    }));
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    this.system.disconnectSystemEvents();
  }

  toggleDarkMode() {
    this.shell.toggleDarkMode();
  }

  toggleMode() {
    this.shell.toggleMode();
    this.shell.closeMobileNav();
  }

  onLogout() {
    this.auth.logout();
    this.shell.closeMobileNav();
    this.router.navigate(['/login']);
  }

  closeMobileNav() {
    this.shell.closeMobileNav();
  }

  navGroups(role?: string | null) {
    return this.shell.navGroups(role);
  }

  projectQueryParams(item: AppNavItem): Record<string, string> | null {
    const projectId = this.projectContext.selectedProjectId();
    return item.projectScoped && projectId ? { projectId } : null;
  }

  get isFullscreenRoute(): boolean {
    return this.shell.routeUrl().startsWith('/codehug');
  }

  get isPublicPairRoute(): boolean {
    return this.shell.routeUrl().split(/[?#]/, 1)[0] === '/pair-dev';
  }

  onNavClick(event: Event) {
    const summary = (event.target as Element).closest('summary');
    if (!summary) return;
    const clicked = summary.closest('details');
    document.querySelectorAll('.app-nav details').forEach(el => {
      if (el !== clicked) (el as HTMLDetailsElement).open = false;
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    if (!(event.target as Element).closest('.app-nav')) {
      document.querySelectorAll('.app-nav details[open]').forEach(el => {
        (el as HTMLDetailsElement).open = false;
      });
    }
  }

  private _applyTuiAuthIfPresent(): void {
    const ctx = this.bridge.tuiAuthContext;
    if (!ctx.hubToken && !ctx.oidcToken) return;
    if (ctx.hubUrl) {
      this.dir.upsert({ name: 'hub', role: 'hub', url: ctx.hubUrl, token: '' });
    }
    if (ctx.hubToken) {
      // Always apply TUI token — replaces expired tokens too
      this.auth.setTokens(ctx.hubToken);
    }
    if (ctx.oidcToken) {
      this.auth.setOidcAccessToken(ctx.oidcToken);
    }
  }

  private startEventStream() {
    const hub = this.system.resolveHubAgent();
    if (!hub) return;
    this.system.ensureSystemEvents(hub.url);
  }

  private async bootstrapEmbeddedRuntime(): Promise<void> {
    if (!this.mobile.isNative) return;
    this.ensureLocalMobileAgentDirectory();
    const hub = this.dir.list().find((agent) => agent.name === 'hub')
      ?? this.dir.list().find((agent) => agent.role === 'hub');
    if (hub && !usesEmbeddedAndroidHub(hub.url)) return;
    try {
      await this.pythonRuntime.ensureEmbeddedControlPlane();
    } catch (error) {
      // Keep startup resilient. Users can still manage runtime manually via /python-runtime.
      console.error('Embedded runtime startup failed', error);
    }
  }

  private ensureLocalMobileAgentDirectory(): void {
    const current = this.dir.list();
    const hub = current.find((a) => a.name === 'hub') ?? current.find((a) => a.role === 'hub');
    const worker = current.find((a) => a.name === 'worker');
    const legacyAlphaWorker = current.find((a) => a.name === 'alpha' && /^http:\/\/127\.0\.0\.1:500[01]\/?$/.test((a.url || '').trim()));
    const workerUrl = 'http://127.0.0.1:5000';

    if (!hub) {
      this.dir.upsert({ name: 'hub', role: 'hub', url: 'http://127.0.0.1:5000', token: '' });
    }

    if (!worker) {
      if (legacyAlphaWorker) {
        this.dir.upsert({ ...legacyAlphaWorker, name: 'worker', role: 'worker', url: workerUrl });
        this.dir.remove('alpha');
      } else {
        this.dir.upsert({ name: 'worker', role: 'worker', url: workerUrl, token: '' });
      }
    } else if ((worker.url || '').trim() !== workerUrl) {
      this.dir.upsert({ ...worker, role: 'worker', url: workerUrl });
      if (legacyAlphaWorker) this.dir.remove('alpha');
    } else if (legacyAlphaWorker) {
      this.dir.remove('alpha');
    }
  }

  @HostListener('document:touchstart', ['$event'])
  onGlobalTouchStart(event: TouchEvent): void {
    if (!this.shouldHandleMobileDrawerSwipe() || event.touches.length !== 1) {
      this.resetSwipeTracking();
      return;
    }
    const touch = event.touches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    const navOpen = this.shell.mobileNavOpen();
    this.trackingOpenSwipe = !navOpen && touch.clientX <= this.swipeEdgeWidthPx;
    this.trackingCloseSwipe = navOpen;
  }

  @HostListener('document:touchmove', ['$event'])
  onGlobalTouchMove(event: TouchEvent): void {
    if (!this.shouldHandleMobileDrawerSwipe() || event.touches.length !== 1) return;
    if (!this.trackingOpenSwipe && !this.trackingCloseSwipe) return;

    const touch = event.touches[0];
    const dx = touch.clientX - this.touchStartX;
    const dy = Math.abs(touch.clientY - this.touchStartY);
    if (dy > this.verticalTolerancePx) {
      this.resetSwipeTracking();
      return;
    }

    if (this.trackingOpenSwipe && dx >= this.swipeTriggerPx) {
      this.shell.openMobileNav();
      this.resetSwipeTracking();
      return;
    }
    if (this.trackingCloseSwipe && dx <= -this.swipeTriggerPx) {
      this.shell.closeMobileNav();
      this.resetSwipeTracking();
    }
  }

  @HostListener('document:touchend')
  onGlobalTouchEnd(): void {
    this.resetSwipeTracking();
  }

  @HostListener('document:touchcancel')
  onGlobalTouchCancel(): void {
    this.resetSwipeTracking();
  }

  private shouldHandleMobileDrawerSwipe(): boolean {
    return this.isAndroidNative && this.headerUser() !== null && window.innerWidth <= 900;
  }

  private resetSwipeTracking(): void {
    this.trackingOpenSwipe = false;
    this.trackingCloseSwipe = false;
  }
}
