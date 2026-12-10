import { Menu, Tray, type MenuItemConstructorOptions } from 'electron';
import { manifests } from '@widgets/manifests';
import type { AppState } from '../state/appState';

export interface TrayActions {
  toggleVisible(): void;
  toggleEditMode(): void;
  addWidget(widgetType: string): void;
  openSettings(): void;
  quit(): void;
}

/** Ícone na bandeja com o menu principal; o menu acompanha o estado do app. */
export function createTray(icon: string, state: AppState, actions: TrayActions): Tray {
  const tray = new Tray(icon);
  tray.setToolTip('DeskGlass');

  const build = () => {
    const template: MenuItemConstructorOptions[] = [
      {
        label: state.settings.cardsVisible ? 'Ocultar todos os cards' : 'Mostrar todos os cards',
        click: actions.toggleVisible,
      },
      {
        label: 'Modo de edição',
        type: 'checkbox',
        checked: state.editMode,
        accelerator: state.settings.editShortcut,
        registerAccelerator: false,
        click: actions.toggleEditMode,
      },
      {
        label: 'Adicionar widget',
        submenu: manifests.map((m) => ({
          label: `${m.icon}  ${m.name}`,
          click: () => actions.addWidget(m.id),
        })),
      },
      { type: 'separator' },
      { label: 'Configurações…', click: actions.openSettings },
      { type: 'separator' },
      { label: 'Sair do DeskGlass', click: actions.quit },
    ];
    tray.setContextMenu(Menu.buildFromTemplate(template));
  };

  build();
  state.on('changed', build);
  tray.on('click', () => tray.popUpContextMenu());
  return tray;
}
