import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2, X } from 'lucide-react';
import { imagePlacementRect, type ImagePlacement, type ImportCandidate } from '../core/image-import';
import './image-import.css';

interface Props {
  candidates: ImportCandidate[];
  canvas: { width: number; height: number };
  busy: boolean;
  error: string;
  onChange: (candidates: ImportCandidate[]) => void;
  onCancel: () => void;
  onConfirm: (placement: ImagePlacement) => void;
}

export function ImageImportDialog({ candidates, canvas, busy, error, onChange, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [placement, setPlacement] = useState<ImagePlacement>(() => candidates.every(item => item.image?.width === canvas.width && item.image?.height === canvas.height) ? 'registered' : 'contain');
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { if (node?.open) node.close(); }; }, []);
  const invalid = candidates.some(item => !item.image || (placement === 'registered' && (item.image.width !== canvas.width || item.image.height !== canvas.height)));
  const move = (index: number, direction: number) => { const next = [...candidates]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; onChange(next); };
  return <dialog ref={dialog} className="image-import-dialog" aria-labelledby="image-import-title" aria-describedby="image-import-summary" aria-busy={busy} onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
    <header><div><span className="section-eyebrow">IMPORT WORKSPACE</span><h2 id="image-import-title">圖片匯入檢查</h2></div><button type="button" className="icon-button" aria-label="取消圖片匯入" disabled={busy} onClick={onCancel}><X size={18} /></button></header>
    <p id="image-import-summary">確認 {candidates.length} 張圖片與放置方式，再一次加入圖層。清單由後往前排列，最後一張位於最上層。</p>
    <fieldset disabled={busy} className="import-placement"><legend>放置方式 · 畫布 {canvas.width} × {canvas.height}</legend>
      <label><input type="radio" name="image-placement" value="registered" checked={placement === 'registered'} onChange={() => setPlacement('registered')} /><span><strong>共用畫布（保持對位）</strong><small>每張尺寸需與專案畫布相同，保留透明留白與原始位置。</small></span></label>
      <label><input type="radio" name="image-placement" value="contain" checked={placement === 'contain'} onChange={() => setPlacement('contain')} /><span><strong>等比縮放至畫布</strong><small>置中完整顯示，不拉伸；不同大小的部件不會自動對位。</small></span></label>
      <label><input type="radio" name="image-placement" value="native" checked={placement === 'native'} onChange={() => setPlacement('native')} /><span><strong>原始尺寸置中</strong><small>保持像素尺寸，超出畫布的區域會裁切。</small></span></label>
    </fieldset>
    <ol className="import-candidate-list" aria-label="待匯入圖片順序">{candidates.map((candidate, index) => {
      const image = candidate.image;
      const mismatch = placement === 'registered' && image && (image.width !== canvas.width || image.height !== canvas.height);
      const rect = image ? imagePlacementRect(image, canvas, placement === 'registered' && mismatch ? 'native' : placement) : null;
      return <li key={candidate.id}><span className="import-order">{index + 1}</span><div className="import-thumbnail" style={{ aspectRatio: `${canvas.width} / ${canvas.height}` }}>{image && rect ? <img src={image.data} alt={`${candidate.name} 放置預覽`} style={{ left: `${rect.x / canvas.width * 100}%`, top: `${rect.y / canvas.height * 100}%`, width: `${rect.width / canvas.width * 100}%`, height: `${rect.height / canvas.height * 100}%` }} /> : <ImagePlus size={20} />}</div><div className="import-file-info"><strong title={candidate.name}>{candidate.name}</strong><span>{image ? `${image.width} × ${image.height} · ` : ''}{(candidate.size / 1024 / 1024).toFixed(2)} MiB</span>{(candidate.error || mismatch) && <small className="import-file-error">{candidate.error || `尺寸不同：需要 ${canvas.width} × ${canvas.height}`}</small>}</div><div className="import-row-actions"><button type="button" aria-label={`將 ${candidate.name} 往後一層`} title="往後一層" disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></button><button type="button" aria-label={`將 ${candidate.name} 往前一層`} title="往前一層" disabled={busy || index === candidates.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></button><button type="button" aria-label={`移除 ${candidate.name}`} title="從本批移除" disabled={busy} onClick={() => onChange(candidates.filter(item => item.id !== candidate.id))}><Trash2 size={15} /></button></div></li>;
    })}</ol>
    {!candidates.length && <p role="status">已移除所有圖片。取消後可重新選擇檔案。</p>}
    <p className="import-boundaries">加入的是獨立圖片圖層；隱藏部位需事先補畫，動作綁定需另外設定。匯入後可調整位置、順序與透明度，並以「復原」撤銷整批。</p>
    {error && <p className="import-error" role="alert">{error}</p>}
    <footer><button type="button" className="quiet-button" disabled={busy} onClick={onCancel}>取消</button><button type="button" className="primary-button" disabled={busy || invalid || !candidates.length} onClick={() => onConfirm(placement)}>{busy ? '正在建立圖層…' : `加入 ${candidates.length} 個圖層`}</button></footer>
  </dialog>;
}
