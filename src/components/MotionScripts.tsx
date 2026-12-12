import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clapperboard, Play, Plus, X } from 'lucide-react';
import { exampleMotionLabel } from '../core/examples';
import { clamp, type Layer, type Project } from '../core/model';
import { motionNames } from '../core/motions';
import { builtInScripts, maxScripts, maxScriptSteps, motionStepAt, type MotionScript, type MotionStep, type ObjectCue } from '../core/motion-scripts';
import './motion-scripts.css';

export function MotionScriptControls({ scripts, active, onSelect, onEdit, onNew }: {
  scripts: MotionScript[]; active?: string; onSelect: (id?: string) => void; onEdit: (script: MotionScript) => void; onNew: () => void;
}) {
  const selected = [...scripts, ...builtInScripts].find(script => script.id === active);
  return <div className="motion-script-controls">
    <label><Clapperboard size={16} /> 動作腳本
      <select value={active ?? ''} onChange={event => onSelect(event.target.value || undefined)}>
        <option value="">單一動畫／時間軸</option>
        <optgroup label="內建腳本">{builtInScripts.map(script => <option key={script.id} value={script.id}>{script.name}</option>)}</optgroup>
        {scripts.length > 0 && <optgroup label="我的腳本">{scripts.map(script => <option key={script.id} value={script.id}>{script.name}</option>)}</optgroup>}
      </select>
    </label>
    <div className="motion-script-actions">
      <button type="button" onClick={onNew} disabled={scripts.length >= maxScripts}><Plus size={16} />新增腳本</button>
      {selected && <button type="button" disabled={scripts.length >= maxScripts && builtInScripts.some(script => script.id === selected.id)} onClick={() => onEdit(selected)}>{builtInScripts.some(script => script.id === selected.id) ? '複製並編輯' : '編輯腳本'}</button>}
    </div>
  </div>;
}

export function newMotionScript(source?: MotionScript): MotionScript {
  return { id: crypto.randomUUID(), name: source ? `${source.name}（副本）` : '我的動作腳本',
    steps: source ? structuredClone(source.steps) : [{ motion: '揮手招呼', seconds: 4, objects: [] }] };
}

export function ScriptSteps({ script, time, character, onSeek }: { script: MotionScript; time: number; character?: string; onSeek: (time: number) => void }) {
  const { index } = motionStepAt(script, time);
  let start = 0;
  return <ol className="motion-script-steps" aria-label="腳本步驟">{script.steps.map((step, i) => {
    const time = start;
    start += step.seconds;
    return <li key={i}><button type="button" aria-current={i === index ? 'step' : undefined} onClick={() => onSeek(time)}>
      {exampleMotionLabel(character, step.motion)} <span>{step.seconds} 秒</span>
    </button></li>;
  })}</ol>;
}

type EditableStep = MotionStep & { key: string };
function editable(step: MotionStep): EditableStep { return { ...step, key: crypto.randomUUID() }; }
const inherited = 'inherit';

function NumberField({ label, min, max, value, step = 1, onChange }: { label: string; min: number; max: number; value: number; step?: number; onChange: (value: number) => void }) {
  return <label>{label}<input type="number" min={min} max={max} step={step} defaultValue={value}
    onBlur={event => { event.currentTarget.value = String(clamp(event.currentTarget.valueAsNumber || 0, min, max)); }}
    onChange={event => { const next = event.currentTarget.valueAsNumber; if (Number.isFinite(next)) onChange(clamp(next, min, max)); else if (event.currentTarget.value === '') onChange(clamp(0, min, max)); }} /></label>;
}

function ObjectEditor({ cue, layer, onChange, onRemove }: { cue: ObjectCue; layer: Layer; onChange: (change: Partial<ObjectCue>) => void; onRemove: () => void }) {
  return <fieldset className="motion-object">
    <legend>{layer.name}</legend>
    <div className="motion-script-fields">
      <label>顯示狀態<select value={cue.visible === undefined ? inherited : String(cue.visible)} onChange={event => onChange({ visible: event.target.value === inherited ? undefined : event.target.value === 'true' })}><option value={inherited}>沿用圖層設定</option><option value="true">顯示</option><option value="false">隱藏</option></select></label>
      {!!layer.variants?.length && <label>切換素材<select value={cue.variant ?? inherited} onChange={event => onChange({ variant: event.target.value === inherited ? undefined : event.target.value })}>
        <option value={inherited}>沿用圖層設定</option><option value="">原圖</option>
        {layer.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
      </select></label>}
      <NumberField label="水平移動（px）" min={-500} max={500} value={cue.x ?? 0} onChange={x => onChange({ x })} />
      <NumberField label="垂直移動（px）" min={-500} max={500} value={cue.y ?? 0} onChange={y => onChange({ y })} />
      <NumberField label="旋轉（°）" min={-180} max={180} value={cue.rotation ?? 0} onChange={rotation => onChange({ rotation })} />
    </div>
    <button type="button" aria-label={`移除${layer.name}控制`} onClick={onRemove}><X size={16} />移除物件控制</button>
  </fieldset>;
}

export function MotionScriptDialog({ script, layers, character, onClose, onSave, onDelete }: {
  script: MotionScript; layers: Project['layers']; character?: string; onClose: () => void;
  onSave: (script: MotionScript) => void; onDelete?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(script.name);
  const [steps, setSteps] = useState(() => script.steps.map(editable));
  const [active, setActive] = useState(steps[0].key);
  const activeIndex = steps.findIndex(step => step.key === active);
  const step = steps[activeIndex];
  const remaining = layers.filter(layer => !step.objects.some(cue => cue.layerId === layer.id));
  const updateStep = (change: Partial<MotionStep>) => setSteps(previous => previous.map(item => item.key === active ? { ...item, ...change } : item));
  const move = (direction: number) => {
    const next = [...steps], index = activeIndex + direction;
    [next[index], next[activeIndex]] = [next[activeIndex], next[index]];
    setSteps(next);
  };
  useEffect(() => {
    const node = dialog.current, opener = document.activeElement;
    node?.showModal();
    nameInput.current?.focus();
    return () => { node?.close(); if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className="motion-script-dialog" aria-labelledby="motion-script-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) { nameInput.current?.focus(); return; }
      onSave({ id: script.id, name: name.trim(), steps: steps.map(({ key: _key, ...value }) => value) });
    }}>
      <header><h2 id="motion-script-title">編排動作腳本</h2><button type="button" aria-label="關閉腳本編輯" onClick={onClose}><X size={20} /></button></header>
      <div className="motion-script-scroll">
        <label>腳本名稱<input ref={nameInput} value={name} required maxLength={80} onChange={event => setName(event.target.value)} /></label>
        <ol className="motion-script-steps" aria-label="步驟順序">
          {steps.map((item, i) => <li key={item.key}><button type="button" aria-pressed={item.key === active} onClick={() => setActive(item.key)}>{i + 1}. {exampleMotionLabel(character, item.motion)}</button></li>)}
        </ol>
        <div className="motion-script-actions">
          <button type="button" disabled={steps.length >= maxScriptSteps} onClick={() => { const next = editable({ motion: '輕柔待機', seconds: 3, objects: [] }); setSteps([...steps, next]); setActive(next.key); }}><Plus size={16} />新增步驟</button>
          <button type="button" disabled={activeIndex === 0} onClick={() => move(-1)}><ChevronUp size={16} />提前</button>
          <button type="button" disabled={activeIndex === steps.length - 1} onClick={() => move(1)}><ChevronDown size={16} />延後</button>
          <button type="button" disabled={steps.length === 1} onClick={() => { setSteps(steps.filter(item => item.key !== active)); setActive(steps[activeIndex ? activeIndex - 1 : 1].key); }}>刪除步驟</button>
        </div>
        <fieldset className="motion-step" key={step.key}>
          <legend>第 {activeIndex + 1} 步</legend>
          <div className="motion-script-fields">
            <label>動作<select value={step.motion} onChange={event => updateStep({ motion: event.target.value })}>
              <option>保持姿勢</option>{motionNames.map(motion => <option key={motion} value={motion}>{exampleMotionLabel(character, motion)}</option>)}
            </select></label>
            <NumberField label="持續秒數" min={.5} max={30} step={.01} value={step.seconds} onChange={seconds => updateStep({ seconds })} />
            <label>風力<select value={step.wind === undefined ? inherited : String(step.wind)} onChange={event => updateStep({ wind: event.target.value === inherited ? undefined : Number(event.target.value) })}>
              <option value={inherited}>跟隨動作</option><option value="0">無風</option><option value="0.25">微風</option><option value="0.55">中風</option><option value="0.9">強風</option>
              {step.wind !== undefined && ![0, .25, .55, .9].includes(step.wind) && <option value={step.wind}>{Math.round(step.wind * 100)}%</option>}
            </select></label>
          </div>
          <label>加入要控制的物件<select value="" disabled={!remaining.length} onChange={event => updateStep({ objects: [...step.objects, { layerId: event.target.value }] })}>
            <option value="" disabled>選擇圖層</option>{remaining.map(layer => <option key={layer.id} value={layer.id}>{layer.name}</option>)}
          </select></label>
          {step.objects.map((cue, index) => {
            const layer = layers.find(item => item.id === cue.layerId);
            return layer && <ObjectEditor key={cue.layerId} cue={cue} layer={layer} onChange={change => updateStep({ objects: step.objects.map((object, i) => i === index ? { ...object, ...change } : object) })} onRemove={() => updateStep({ objects: step.objects.filter((_, i) => i !== index) })} />;
          })}
        </fieldset>
      </div>
      <footer>
        {onDelete && <button type="button" onClick={onDelete}>刪除腳本</button>}
        <button type="button" onClick={onClose}>取消</button>
        <button className="motion-save" type="submit"><Play size={16} />儲存並播放</button>
      </footer>
    </form>
  </dialog>;
}
