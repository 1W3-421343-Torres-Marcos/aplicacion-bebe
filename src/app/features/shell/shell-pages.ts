import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ModuleCardComponent } from '../../shared/components/module-card/module-card.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Inicio</h1>
      <app-module-card
        title="Pecho natural"
        subtitle="Próximo módulo en Fase F2"
        accent="nursing"
      >
        <p class="text-sm text-muted">
          Acá verás hace cuánto fue la última toma, el cronómetro persistente y el próximo pecho sugerido.
        </p>
      </app-module-card>
      <app-module-card
        title="Pañales"
        subtitle="Próximo módulo en Fase F3"
        accent="diapers"
      >
        <p class="text-sm text-muted">
          Registro rápido de un toque para pis, caca o ambos con guía orientativa neonatal.
        </p>
      </app-module-card>
    </div>
  `,
})
export class HomePageComponent {}

@Component({
  selector: 'app-log-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Registro rápido</h1>
      <app-module-card
        title="Pañales y molestias"
        subtitle="Módulos planificados para F3"
        accent="discomfort"
      >
        <p class="text-sm text-muted">
          Acceso directo en zona del pulgar para eventos diarios y molestias maternas.
        </p>
      </app-module-card>
    </div>
  `,
})
export class LogPageComponent {}

@Component({
  selector: 'app-milk-bank-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Banco de leche</h1>
      <app-module-card
        title="Sacaleches, stock FIFO y mamadera"
        subtitle="Módulo planificado para F5"
        accent="milk"
      >
        <p class="text-sm text-muted">
          Control de extracciones, vencimientos orientativos y consumo en orden FIFO.
        </p>
      </app-module-card>
    </div>
  `,
})
export class MilkBankPageComponent {}

@Component({
  selector: 'app-summaries-page',
  standalone: true,
  imports: [ModuleCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <h1 class="font-heading text-2xl font-bold text-primary">Resúmenes y respaldo</h1>
      <app-module-card
        title="Hoy, 7 días, 30 días y WhatsApp"
        subtitle="Módulos planificados para F4 y F6"
        accent="growth"
      >
        <p class="text-sm text-muted">
          Métricas calculadas dinámicamente desde eventos crudos y exportación JSON/WhatsApp.
        </p>
      </app-module-card>
    </div>
  `,
})
export class SummariesPageComponent {}
