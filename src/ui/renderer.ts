import { clamp, getMaxPatience } from '../engine/state';
import type { CaseDefinition, GameState, PlayerProfile } from '../types/clinic';
import { formatTime } from './format';
import { barHTML, elapsedText, roomHTML, waitHTML, waitText } from './views/clinic';
import { compendiumHTML, type CompendiumFilter } from './views/compendium';
import { endHTML } from './views/end';
import { modalHTML, modalSignature } from './views/modals';
import { summaryHTML } from './views/summary';
import { titleHTML } from './views/title';
import { workshopHTML, type WorkshopUIState } from './views/workshop';

export interface RenderContext {
  state: GameState;
  profile: PlayerProfile;
  caseMap: Record<string, CaseDefinition>;
  compendiumFilter: CompendiumFilter;
  workshop: WorkshopUIState;
}

export class ClinicRenderer {
  private lastScreen = '';
  private lastModalSig = '';
  private lastBarHTML = '';
  private lastWaitHTML = '';
  private lastRoomHTML = '';
  private lastCur: string | null = null;

  render(ctx: RenderContext, forceFull = false): void {
    const app = document.querySelector<HTMLElement>('#app');
    const modalRoot = document.querySelector<HTMLElement>('#modal');
    if (!app || !modalRoot) return;

    const { state, profile, caseMap, compendiumFilter, workshop } = ctx;

    // 1. Clinic screen uses persistent targeted zones -> ZERO full-page wipe / ZERO modal flicker!
    if (state.screen === 'clinic') {
      const needShell = forceFull || this.lastScreen !== 'clinic';
      if (needShell) {
        app.innerHTML = `<div id="bar-slot"></div><main id="main"><div id="clinic-grid" class="clinic ${state.cur ? 'busy' : ''}"><section id="wait-zone" class="wait"></section><section id="room-zone" class="room"></section></div></main>`;
        this.lastBarHTML = '';
        this.lastWaitHTML = '';
        this.lastRoomHTML = '';
      }

      const grid = app.querySelector('#clinic-grid');
      if (grid) grid.classList.toggle('busy', !!state.cur);

      const nextBar = barHTML(state, profile, false);
      if (nextBar !== this.lastBarHTML) {
        const slot = app.querySelector('#bar-slot');
        if (slot) slot.innerHTML = nextBar;
        this.lastBarHTML = nextBar;
      }

      const nextWait = waitHTML(state);
      if (nextWait !== this.lastWaitHTML) {
        const wz = app.querySelector<HTMLElement>('#wait-zone');
        if (wz) {
          const prevScroll = wz.scrollTop;
          wz.innerHTML = nextWait;
          wz.scrollTop = prevScroll;
        }
        this.lastWaitHTML = nextWait;
      }

      const nextRoom = roomHTML(state, caseMap);
      if (nextRoom !== this.lastRoomHTML) {
        const rz = app.querySelector<HTMLElement>('#room-zone');
        if (rz) {
          const prevSheet = rz.querySelector<HTMLElement>('.sheet');
          const prevScroll = state.cur === this.lastCur && prevSheet ? prevSheet.scrollTop : 0;
          rz.innerHTML = nextRoom;
          const nextSheet = rz.querySelector<HTMLElement>('.sheet');
          if (nextSheet && prevScroll > 0) nextSheet.scrollTop = prevScroll;
        }
        this.lastRoomHTML = nextRoom;
        this.lastCur = state.cur;
      }
    } else {
      const prevPage = app.querySelector<HTMLElement>('.page');
      const prevScroll = this.lastScreen === state.screen && prevPage ? prevPage.scrollTop : 0;

      if (state.screen === 'title') {
        app.innerHTML = titleHTML(state, profile);
      } else if (state.screen === 'summary') {
        app.innerHTML = barHTML(state, profile, true) + `<main id="main">${summaryHTML(state, caseMap)}</main>`;
      } else if (state.screen === 'end') {
        app.innerHTML = `<main id="main" style="padding-top:12px">${endHTML(state, caseMap)}</main>`;
      } else if (state.screen === 'compendium') {
        app.innerHTML = `<main id="main" style="padding-top:12px">${compendiumHTML(profile, compendiumFilter)}</main>`;
      } else if (state.screen === 'workshop') {
        app.innerHTML = `<main id="main" style="padding-top:12px">${workshopHTML(profile, workshop)}</main>`;
      }

      const nextPage = app.querySelector<HTMLElement>('.page');
      if (nextPage && prevScroll > 0) nextPage.scrollTop = prevScroll;
    }

    this.lastScreen = state.screen;

    // 2. Modal updates ONLY when modal signature changes (never wipes dx/tx mid-read!)
    const nextModalSig = modalSignature(state);
    if (forceFull || nextModalSig !== this.lastModalSig) {
      const prevCard = modalRoot.querySelector<HTMLElement>('.card');
      const prevCardScroll =
        state.modal && prevCard && this.lastModalSig.split(':')[0] === state.modal.type
          ? prevCard.scrollTop
          : 0;
      modalRoot.innerHTML = state.modal ? modalHTML(state, caseMap) : '';
      const nextCard = modalRoot.querySelector<HTMLElement>('.card');
      if (nextCard && prevCardScroll > 0) nextCard.scrollTop = prevCardScroll;
      this.lastModalSig = nextModalSig;
    }
  }

  /** Lightweight 1-tick DOM patch for clock & patience bars (zero reflow/re-render) */
  patchLive(state: GameState): void {
    const ck = document.querySelector('#ck');
    if (ck) ck.textContent = formatTime(state.clock);

    document.querySelectorAll<HTMLElement>('[data-pat]').forEach((el) => {
      const id = el.dataset.pat;
      if (!id) return;
      const p = state.patients[id];
      if (!p) return;
      const f = clamp(1 - p.waited / getMaxPatience(state, p), 0, 1);
      const bar = el.firstElementChild as HTMLElement | null;
      if (bar) bar.style.width = `${(f * 100).toFixed(1)}%`;
      el.classList.toggle('low', f < 0.3);
    });

    document.querySelectorAll<HTMLElement>('[data-wt]').forEach((el) => {
      const id = el.dataset.wt;
      if (!id) return;
      const p = state.patients[id];
      if (p) el.textContent = waitText(p);
    });

    const elapsedEl = document.querySelector('#elapsed');
    if (elapsedEl && state.cur) {
      const p = state.patients[state.cur];
      if (p) elapsedEl.textContent = elapsedText(state, p);
    }
  }
}
