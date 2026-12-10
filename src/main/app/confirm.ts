import { BrowserWindow, dialog, type WebContents } from 'electron';

/**
 * Pede confirmação para uma ação destrutiva ("Cancelar" é o padrão). O diálogo é modal à
 * janela visível que pediu, o que impede abrir dois diálogos com cliques repetidos; pedidos
 * vindos do host oculto (barra de edição dos cards) abrem um diálogo solto.
 */
export async function confirmAction(
  requester: WebContents,
  title: string,
  message: string,
  detail: string,
  ok: string,
): Promise<boolean> {
  const parent = BrowserWindow.fromWebContents(requester);
  const options = {
    type: 'warning' as const,
    title,
    message,
    detail,
    buttons: [ok, 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  };
  const { response } =
    parent && parent.isVisible()
      ? await dialog.showMessageBox(parent, options)
      : await dialog.showMessageBox(options);
  return response === 0;
}
