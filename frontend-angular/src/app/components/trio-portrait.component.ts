import { Component, Input } from '@angular/core';

const portraits = new Map([
  ['Infinity', 'Entdeckerin'],
  ['Ananta', 'Koordinatorin'],
  ['Luna', 'Prüferin'],
]);

@Component({
  standalone: true,
  selector: 'app-trio-portrait',
  template: `
    @for (pet of members; track pet) {
      <picture>
        <source media="(prefers-reduced-motion: no-preference)"
                [srcset]="'assets/ananta-trio/' + pet + '.webp'" />
        <img [src]="'assets/ananta-trio/' + pet + '.png'" width="64" height="64"
             loading="lazy" [alt]="pet + ' · ' + roles.get(pet)" />
      </picture>
    }
  `,
  styles: [`
    :host { display: inline-flex; vertical-align: middle; }
    img { object-fit: contain; margin-inline-end: .4rem; }
  `],
})
export class TrioPortraitComponent {
  readonly roles = portraits;
  members: string[] = [];

  @Input() set name(value: string | null | undefined) {
    this.members = [...portraits.keys()].filter(pet =>
      value === 'Ananta-Trio' || value === 'Ananta-Trio - ' + pet ||
      value === pet + ' – ' + portraits.get(pet));
  }
}
