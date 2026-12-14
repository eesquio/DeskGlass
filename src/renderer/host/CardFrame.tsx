import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { resolveAppearance, type CustomTheme } from '@shared/appearance';
import type { CardInstance } from '@shared/config';
import { getManifest } from '@widgets/manifests';
import { useCardContext } from '@ui/CardContext';
import { cardSurfaceProps } from '@ui/cardStyle';
import { CloseIcon, GearIcon, LockIcon, MoveIcon, UnlockIcon } from '@ui/icons';
import { useWindowSize } from '@ui/useWindowSize';
import { WidgetView } from '@ui/WidgetView';

const api = window.deskglass;

/** Intervalo mínimo entre avisos de "o ponteiro está numa área que aceita arquivos". */
const PROBE_MS = 100;

/** Fora do modo de edição o card deixa o clique passar, exceto sobre `[data-interactive]`. */
function useInteractiveTracking(cardId: string, enabled: boolean): void {
  const { doc } = useCardContext();
  useEffect(() => {
    if (!enabled) return;
    let current = false;
    const update = (on: boolean) => {
      if (on === current) return;
      current = on;
      api.send('card:interactive', cardId, on);
    };
    // O alvo é um Element de outro documento: `instanceof` não funciona entre janelas.
    const check = (target: Element | null) =>
      update(Boolean(target?.closest?.('[data-interactive]')));
    // Botão pressionado num controle (arrastando o volume): se o card largasse o mouse agora, o
    // controle nunca receberia o "soltar". Espera o botão subir.
    const dragging = (e: MouseEvent) => current && e.buttons !== 0;
    let lastProbe = 0;
    const onMove = (e: MouseEvent) => {
      // O Windows repassa o movimento sem dizer se há botão pressionado: quem confere é o principal.
      const target = e.target as Element | null;
      if (e.timeStamp - lastProbe >= PROBE_MS && target?.closest?.('[data-dropzone]')) {
        lastProbe = e.timeStamp;
        api.send('card:drop-probe', cardId);
      }
      if (!dragging(e)) check(e.target as Element | null);
    };
    // Durante um arraste o alvo do evento é sempre o controle: olha o que há sob o ponteiro (nada,
    // se o botão foi solto fora do card).
    const onUp = (e: MouseEvent) => check(doc.elementFromPoint(e.clientX, e.clientY));
    const onLeave = (e: MouseEvent) => {
      if (!dragging(e)) update(false);
    };
    const offLeft = api.on('card:pointer-left', (id) => {
      if (id === cardId) current = false;
    });
    doc.addEventListener('mousemove', onMove);
    doc.addEventListener('mouseup', onUp);
    doc.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      offLeft();
      doc.removeEventListener('mousemove', onMove);
      doc.removeEventListener('mouseup', onUp);
      doc.documentElement.removeEventListener('mouseleave', onLeave);
      update(false);
    };
  }, [cardId, enabled, doc]);
}

function ResizeGrip({ cardId }: { cardId: string }) {
  const { win } = useCardContext();
  const start = useRef<{ x: number; y: number } | null>(null);
  const delta = useRef({ dx: 0, dy: 0 });
  const frame = useRef(0);

  const flush = () => {
    frame.current = 0;
    api.send('card:resize', cardId, 'move', delta.current.dx, delta.current.dy);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.screenX, y: e.screenY };
    delta.current = { dx: 0, dy: 0 };
    api.send('card:resize', cardId, 'start', 0, 0);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    delta.current = { dx: e.screenX - start.current.x, dy: e.screenY - start.current.y };
    if (!frame.current) frame.current = win.requestAnimationFrame(flush);
  };
  const onPointerUp = () => {
    if (!start.current) return;
    if (frame.current) win.cancelAnimationFrame(frame.current);
    frame.current = 0;
    start.current = null;
    api.send('card:resize', cardId, 'end', delta.current.dx, delta.current.dy);
  };

  return (
    <div
      className="dg-resize-grip"
      title="Redimensionar"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    />
  );
}

function EditBar({ card }: { card: CardInstance }) {
  const name = getManifest(card.widgetType)?.name ?? card.widgetType;
  return (
    <div className="dg-editbar">
      <div className={`dg-editbar__title${card.locked ? '' : ' dg-drag'}`}>
        <MoveIcon width={13} height={13} />
        <span>{card.locked ? `${name} · travado` : name}</span>
      </div>
      <button
        className={`dg-iconbtn${card.locked ? ' is-active' : ''}`}
        title={card.locked ? 'Destravar posição e tamanho' : 'Travar posição e tamanho'}
        onClick={() => void api.invoke('cards:update', card.id, { locked: !card.locked })}
      >
        {card.locked ? <LockIcon /> : <UnlockIcon />}
      </button>
      <button
        className="dg-iconbtn"
        title="Configurar"
        onClick={() => void api.invoke('ui:open-settings', card.id)}
      >
        <GearIcon />
      </button>
      <button
        className="dg-iconbtn is-danger"
        title="Remover card"
        onClick={() => void api.invoke('cards:remove', card.id)}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

interface CardFrameProps {
  card: CardInstance;
  themes: readonly CustomTheme[];
  editMode: boolean;
}

export function CardFrame({ card, themes, editMode }: CardFrameProps) {
  const { win } = useCardContext();
  const size = useWindowSize(win);

  useEffect(() => {
    api.send('card:ready', card.id);
  }, [card.id]);

  useInteractiveTracking(card.id, !editMode);

  // Arraste vindo de fora no modo de edição: a superfície para de mover o card e aceita o item.
  const [receiving, setReceiving] = useState(false);
  useEffect(
    () => api.on('card:incoming-drag', (id, on) => id === card.id && setReceiving(on)),
    [card.id],
  );

  const classes = [
    'dg-card',
    editMode && 'is-editing',
    receiving && 'is-receiving',
    card.locked && 'is-locked',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...cardSurfaceProps(resolveAppearance(card.appearance, themes))}>
      <div className="dg-card__content">
        <WidgetView
          widgetType={card.widgetType}
          layout={card.layout}
          config={card.config}
          size={size}
        />
      </div>
      {editMode && <EditBar card={card} />}
      {editMode && !card.locked && <ResizeGrip cardId={card.id} />}
    </div>
  );
}
