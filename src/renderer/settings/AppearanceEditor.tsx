import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  FONTS,
  FONT_IDS,
  LIMITS,
  allThemes,
  effectiveRadius,
  effectiveShadow,
  findTheme,
  resolveAppearance,
  type AppearanceStyle,
  type CustomTheme,
  type StyleOverrides,
} from '@shared/appearance';
import type { CardInstance } from '@shared/config';
import type { Size } from '@shared/types';
import { ColorField, Segmented, Slider } from '@ui/controls';
import { WidgetPreview } from '@ui/WidgetPreview';

const api = window.deskglass;
const THEME_BOX = { width: 136, height: 80 };

const percent = (v: number) => `${Math.round(v * 100)}%`;
const px = (v: number) => `${v} px`;

export interface OverridesDraft {
  draft: StyleOverrides;
  set(patch: StyleOverrides): void;
  reset(): void;
}

/**
 * Ajustes enviados ao principal no máximo uma vez por quadro; enquanto há envio pendente,
 * o rascunho local manda (evita o controle "voltar" durante o arraste).
 */
export function useOverridesDraft(card: CardInstance): OverridesDraft {
  const [draft, setDraft] = useState<StyleOverrides>(card.appearance.overrides);
  const latest = useRef(draft);
  const frame = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    if (pending.current) return;
    latest.current = card.appearance.overrides;
    setDraft(card.appearance.overrides);
  }, [card.appearance.overrides]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const replace = (next: StyleOverrides) => {
    latest.current = next;
    setDraft(next);
    pending.current = true;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      void api
        .invoke('cards:update', card.id, { appearance: { overrides: latest.current } })
        .finally(() => {
          if (!frame.current) pending.current = false;
        });
    });
  };

  return {
    draft,
    set: (patch: StyleOverrides) => replace({ ...latest.current, ...patch }),
    reset: () => replace({}),
  };
}

function Field(props: {
  label: string;
  modified: boolean;
  children: ReactNode;
  hint?: string;
  /** `warn` quando a escolha atual não tem efeito. */
  hintTone?: 'note' | 'warn';
}) {
  return (
    <div className="field">
      <span className="field__label">
        {props.label}
        {props.modified && (
          <span className="field__dot" title="Ajustado neste card" aria-label="ajustado" />
        )}
      </span>
      <div className="field__control">
        {props.children}
        {props.hint && (
          <small className={`field__hint${props.hintTone === 'warn' ? ' is-warn' : ''}`}>
            {props.hint}
          </small>
        )}
      </div>
    </div>
  );
}

interface AppearanceEditorProps {
  card: CardInstance;
  themes: readonly CustomTheme[];
  config: unknown;
  size: Size;
  /** Rascunho dos ajustes (o mesmo que alimenta a pré-visualização grande). */
  overrides: OverridesDraft;
}

export function AppearanceEditor({ card, themes, config, size, overrides }: AppearanceEditorProps) {
  const { draft, set, reset } = overrides;
  const [naming, setNaming] = useState<string | null>(null);
  const theme = findTheme(card.appearance.themeId, themes);
  const style = resolveAppearance({ themeId: theme.id, overrides: draft }, themes);
  const has = (key: keyof AppearanceStyle) => draft[key] !== undefined;
  const modified = Object.values(draft).some((v) => v !== undefined);

  const pickTheme = (themeId: string) => {
    if (themeId === theme.id && !modified) return;
    void api.invoke('cards:update', card.id, { appearance: { themeId, overrides: {} } });
  };

  const saveTheme = async (name: string) => {
    const id = await api.invoke('themes:save', name, style);
    await api.invoke('cards:update', card.id, { appearance: { themeId: id, overrides: {} } });
    setNaming(null);
  };

  const outerShadowOff = effectiveShadow(style) !== style.shadow;

  return (
    <>
      <h2 className="page__section">Tema</h2>
      <div className="models" role="radiogroup" aria-label="Tema">
        {allThemes(themes).map((t) => {
          const selected = t.id === theme.id;
          return (
            <button
              key={t.id}
              role="radio"
              aria-checked={selected}
              className="model"
              onClick={() => pickTheme(t.id)}
            >
              <span className="model__stage">
                <WidgetPreview
                  widgetType={card.widgetType}
                  layout={card.layout}
                  config={config}
                  size={size}
                  box={THEME_BOX}
                  appearance={t.style}
                />
              </span>
              <span className="model__name">
                {t.name}
                {selected && modified && <small> com ajustes</small>}
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="page__section">Ajustes deste card</h2>
      <div className="options options--fields">
        <Field label="Fundo" modified={has('background') || has('opacity')}>
          <ColorField
            label="Cor de fundo"
            value={style.background}
            onChange={(background) => set({ background })}
          />
          <Slider
            label="Opacidade do fundo"
            value={style.opacity}
            min={0}
            max={1}
            step={0.01}
            format={percent}
            onChange={(opacity) => set({ opacity })}
          />
        </Field>
        <Field label="Desfoque" modified={has('blur')}>
          <Segmented
            label="Desfoque"
            hideLabel
            value={style.blur}
            options={[
              { value: 'nenhum', label: 'Nenhum' },
              { value: 'vidro', label: 'Vidro' },
              { value: 'acrilico', label: 'Acrílico' },
            ]}
            onChange={(blur) => set({ blur })}
          />
        </Field>
        <Field label="Texto" modified={has('textColor') || has('accentColor')}>
          <ColorField
            label="Cor do texto"
            value={style.textColor}
            onChange={(textColor) => set({ textColor })}
          />
          <span className="field__sub">Destaque</span>
          <ColorField
            label="Cor de destaque"
            value={style.accentColor}
            onChange={(accentColor) => set({ accentColor })}
          />
        </Field>
        <Field
          label="Cantos"
          modified={has('radius')}
          hint={
            style.blur !== 'nenhum'
              ? 'Com desfoque, o Windows só arredonda os cantos nestes tamanhos.'
              : undefined
          }
        >
          {style.blur === 'nenhum' ? (
            <Slider
              label="Raio dos cantos"
              value={style.radius}
              min={LIMITS.radius.min}
              max={LIMITS.radius.max}
              step={1}
              format={px}
              onChange={(radius) => set({ radius })}
            />
          ) : (
            <Segmented
              label="Cantos"
              hideLabel
              value={String(effectiveRadius(style))}
              options={[
                { value: '0', label: 'Retos' },
                { value: '4', label: 'Pequenos' },
                { value: '8', label: 'Arredondados' },
              ]}
              onChange={(v) => set({ radius: Number(v) })}
            />
          )}
        </Field>
        <Field
          label="Borda"
          modified={has('borderWidth') || has('borderColor') || has('borderOpacity')}
        >
          <Slider
            label="Espessura da borda"
            value={style.borderWidth}
            min={LIMITS.borderWidth.min}
            max={LIMITS.borderWidth.max}
            step={0.5}
            format={px}
            onChange={(borderWidth) => set({ borderWidth })}
          />
          <ColorField
            label="Cor da borda"
            value={style.borderColor}
            onChange={(borderColor) => set({ borderColor })}
          />
          <Slider
            label="Opacidade da borda"
            value={style.borderOpacity}
            min={0}
            max={1}
            step={0.01}
            format={percent}
            onChange={(borderOpacity) => set({ borderOpacity })}
          />
        </Field>
        <Field
          label="Sombra"
          modified={has('shadow')}
          hintTone="warn"
          hint={
            outerShadowOff
              ? 'Com desfoque, a sombra do card não se aplica: o Windows desenha a própria sombra suave. O brilho funciona.'
              : undefined
          }
        >
          <Segmented
            label="Sombra"
            hideLabel
            value={style.shadow}
            options={[
              { value: 'nenhuma', label: 'Nenhuma' },
              { value: 'suave', label: 'Suave' },
              { value: 'forte', label: 'Forte' },
              { value: 'brilho', label: 'Brilho' },
            ]}
            onChange={(shadow) => set({ shadow })}
          />
        </Field>
        <Field label="Fonte" modified={has('fontFamily') || has('fontScale')}>
          <select
            className="select"
            aria-label="Família da fonte"
            value={style.fontFamily}
            onChange={(e) => set({ fontFamily: e.target.value as AppearanceStyle['fontFamily'] })}
          >
            {FONT_IDS.map((id) => (
              <option key={id} value={id}>
                {FONTS[id].name}
              </option>
            ))}
          </select>
          <Slider
            label="Tamanho do texto"
            value={style.fontScale}
            min={LIMITS.fontScale.min}
            max={LIMITS.fontScale.max}
            step={0.05}
            format={percent}
            onChange={(fontScale) => set({ fontScale })}
          />
        </Field>
      </div>

      <div className="appearance__actions">
        {modified && (
          <button className="btn" onClick={reset}>
            Voltar ao tema {theme.name}
          </button>
        )}
        {naming === null ? (
          <button className="btn" onClick={() => setNaming(`Meu tema ${themes.length + 1}`)}>
            Salvar como tema
          </button>
        ) : (
          <form
            className="theme-name"
            onSubmit={(e) => {
              e.preventDefault();
              if (naming.trim()) void saveTheme(naming.trim());
            }}
          >
            <input
              className="input"
              aria-label="Nome do tema"
              value={naming}
              maxLength={40}
              autoFocus
              onChange={(e) => setNaming(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setNaming(null)}
            />
            <button className="btn btn--primary" type="submit" disabled={!naming.trim()}>
              Salvar
            </button>
            <button className="btn btn--quiet" type="button" onClick={() => setNaming(null)}>
              Cancelar
            </button>
          </form>
        )}
        <button className="btn" onClick={() => void api.invoke('themes:apply-all', theme.id)}>
          Usar o tema {theme.name} em todos os cards
        </button>
      </div>
      {modified && (
        <p className="page__note">
          Os ajustes deste card não vão junto ao usar o tema em todos. Para isso, salve-os como
          tema.
        </p>
      )}
    </>
  );
}
