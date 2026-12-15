import { html, nothing } from 'lit';
import { CastRenderer, type Cast } from '@elide-dev/code-core/asciicast';
import { observeVisibility } from '@elide-dev/code-core/frame-clock';
import { createPlayback, type Playback } from '@elide-dev/code-core/playback';
import { CodeBlockElement, defineElement } from './code-block.js';

export class PlaybackElement extends CodeBlockElement {
  static override properties = {
    ...CodeBlockElement.properties,
    cast: { attribute: false },
    playLabel: { type: String, attribute: 'play-label' },
    pauseLabel: { type: String, attribute: 'pause-label' },
    restartLabel: { type: String, attribute: 'restart-label' },
  };
  declare cast?: Cast;
  declare playLabel: string;
  declare pauseLabel: string;
  declare restartLabel: string;
  private clock: Playback | undefined;
  private playing = false;
  private stopObserving: (() => void) | undefined;

  constructor() {
    super();
    this.label = 'Terminal recording';
    this.playLabel = 'Play';
    this.pauseLabel = 'Pause';
    this.restartLabel = 'Restart';
  }
  override connectedCallback() {
    super.connectedCallback();
    this.requestUpdate();
  }
  override disconnectedCallback() {
    this.stopObserving?.();
    this.stopObserving = undefined;
    this.clock?.dispose();
    this.clock = undefined;
    super.disconnectedCallback();
  }
  protected override willUpdate(changes: Map<PropertyKey, unknown>) {
    if (!changes.has('cast') && this.clock) return;
    this.stopObserving?.();
    this.stopObserving = undefined;
    this.clock?.dispose();
    this.clock = undefined;
    this.playing = false;
    if (!this.cast || !this.isConnected) {
      if (changes.has('cast')) this.lines = undefined;
      return;
    }
    const renderer = new CastRenderer(this.cast);
    this.lines = renderer.screen(0).lines;
    this.clock = createPlayback({ duration: this.cast.duration });
    this.stopObserving = observeVisibility(this, this.clock);
    this.clock.subscribe(state => {
      const lines = renderer.screen(state.time).lines;
      if (this.lines !== lines) this.lines = lines;
      if (this.playing !== state.playing) {
        this.playing = state.playing;
        this.requestUpdate();
      }
    });
  }
  protected override controls() {
    if (!this.clock || !this.cast?.duration) return nothing;
    return html`<button type="button" @click=${() => this.clock?.toggle()}>
      ${this.playing ? this.pauseLabel : this.playLabel}</button>
      <button type="button" @click=${() => this.clock?.seek(0)}>${this.restartLabel}</button>`;
  }
}
export function definePlayback(registry: CustomElementRegistry = customElements) {
  defineElement(registry, 'eld-playback', PlaybackElement);
}
declare global {
  interface HTMLElementTagNameMap { 'eld-playback': PlaybackElement }
}
