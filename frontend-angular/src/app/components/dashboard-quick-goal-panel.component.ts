import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { NextStepAction } from '../shared/ui/display';
import { FormFieldComponent, PresetOption, PresetPickerComponent } from '../shared/ui/forms';
import { ExplanationNoticeComponent, NextStepsComponent, SafetyNoticeComponent } from '../shared/ui/display';

export interface QuickGoalResult {
  tasks_created: number;
  task_ids: string[];
  goal_id?: string;
}

export interface QuickGoalExpectation {
  title: string;
  goodInput: string;
  expectedResult: string;
  nextAction: string;
}

@Component({
  standalone: true,
  selector: 'app-dashboard-quick-goal-panel',
  imports: [
    FormsModule,
    RouterLink,
    ExplanationNoticeComponent,
    FormFieldComponent,
    NextStepsComponent,
    PresetPickerComponent,
    SafetyNoticeComponent,
  ],
  template: `
    <div class="row gap-sm mt-sm flex-end">
      <div class="flex-1">
        <app-form-field label="Zielbeschreibung" hint="Ein Satz reicht, wenn Ergebnis und Grenze klar sind.">
          <input
            [ngModel]="text"
            (ngModelChange)="textChange.emit($event)"
            placeholder="Zum Beispiel: Entwürfe auch ohne Netz speichern"
            class="w-full"
            aria-label="Zielbeschreibung eingeben"
          />
        </app-form-field>
      </div>
      <button type="button" (click)="submitRequested.emit()" [disabled]="busy || !text.trim()" aria-label="Goal planen und Tasks generieren">
        @if (busy) {
          Plane...
        } @else {
          Ziel planen
        }
      </button>
      <button class="secondary" [routerLink]="['/auto-planner']" aria-label="Zum gefuehrten Assistenten navigieren">Assistent</button>
    </div>
    <details class="goal-suggestions"><summary>Vorlagen und Planungshilfe</summary>
    @if (showHint) {
      <app-explanation-notice class="block mt-sm inline-help" title="Gutes Ziel" message='Beschreibe Ergebnis, Grenze und gewuenschte Pruefung, zum Beispiel: "Analysiere nur das Frontend und schlage drei naechste Schritte vor."'>
        <button class="secondary btn-small" type="button" (click)="dismissHint.emit()">Ausblenden</button>
      </app-explanation-notice>
    }

    <app-preset-picker
      class="block mt-sm"
      [presets]="presets"
      ariaLabel="Goal-Vorlagen"
      (selectPreset)="selectPreset.emit($event.id)"
    ></app-preset-picker>

    @if (expectation) {
      <section class="quick-goal-expectation mt-sm" aria-label="Erwartetes Ergebnis">
        <div>
          <span class="muted font-sm">Passender Input</span>
          <strong>{{ expectation.goodInput }}</strong>
        </div>
        <div>
          <span class="muted font-sm">Erwartetes Ergebnis</span>
          <strong>{{ expectation.expectedResult }}</strong>
        </div>
        <div>
          <span class="muted font-sm">Danach sinnvoll</span>
          <strong>{{ expectation.nextAction }}</strong>
        </div>
      </section>
    }

    @if (!busy && !result && !error && nextSteps.length) {
      <app-next-steps
        class="block mt-sm"
        title="Die nächsten Schritte"
        description="Erst planen, dann Aufgaben verfolgen, danach Ergebnisse pruefen."
        [steps]="nextSteps"
        (selectStep)="selectNextStep.emit($event)"
      ></app-next-steps>
    }
    </details>
    @if (result) {
      <app-safety-notice class="block mt-sm" title="Plan steht bereit" [message]="result.tasks_created + ' Aufgaben wurden angelegt und koennen jetzt verfolgt werden.'" tone="success"></app-safety-notice>
      <div class="card-success mt-sm">
        <div class="row space-between">
          <span><strong>{{ result.tasks_created }}</strong> Aufgaben fuer dieses Ziel</span>
          <div class="row gap-sm">
            @if (result.goal_id) {
              <button class="secondary btn-small" type="button" (click)="openGoal.emit(result.goal_id)">Ziel pruefen</button>
            }
            <button class="secondary btn-small" type="button" (click)="openBoard.emit()">Aufgaben ansehen</button>
          </div>
        </div>
        @if (result.task_ids?.length) {
          <details class="muted status-text-sm mt-sm">
            <summary>Interne Referenzen</summary>
            {{ result.task_ids.slice(0, 3).join(', ') }}{{ result.task_ids.length > 3 ? '...' : '' }}
          </details>
        }
      </div>
      <app-next-steps class="block mt-sm" [steps]="nextSteps" (selectStep)="selectNextStep.emit($event)"></app-next-steps>
    }
    @if (!busy && !result && error) {
      <app-safety-notice class="block mt-sm" title="Planung fehlgeschlagen" [message]="error" tone="danger"></app-safety-notice>
      <app-next-steps class="block mt-sm" [steps]="nextSteps" (selectStep)="selectNextStep.emit($event)"></app-next-steps>
    }
  `,
})
export class DashboardQuickGoalPanelComponent {
  @Input() text = '';
  @Input() busy = false;
  @Input() result: QuickGoalResult | null = null;
  @Input() error = '';
  @Input() presets: PresetOption[] = [];
  @Input() nextSteps: NextStepAction[] = [];
  @Input() showHint = false;
  @Input() expectation: QuickGoalExpectation | null = null;

  @Output() textChange = new EventEmitter<string>();
  @Output() dismissHint = new EventEmitter<void>();
  @Output() selectPreset = new EventEmitter<string>();
  @Output() submitRequested = new EventEmitter<void>();
  @Output() openGoal = new EventEmitter<string>();
  @Output() openBoard = new EventEmitter<void>();
  @Output() selectNextStep = new EventEmitter<NextStepAction>();
}
