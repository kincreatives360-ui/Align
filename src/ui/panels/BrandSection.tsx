import { useState, useEffect, useRef } from 'react';
import { loadBrand, saveBrand, brandFonts, addFont, addLogo, applyBrand, type BrandData } from '../../brand/brand';
import { useProject } from '../../state/store';
import { toast } from '../../state/toastStore';
import { getMedia } from '../../media/store';
import { PlusIcon } from '../icons/PlusIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { UploadIcon } from '../icons/UploadIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { Select } from '../controls/Select';
import { ColorPickerTrigger } from '../controls/color-picker';
import { useUi } from '../../state/uiStore';

export function BrandSection() {
  const [brand, setBrand] = useState<BrandData>(loadBrand());
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  const fontInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const style = useProject(s => s.state.style);
  const mutate = useProject(s => s.mutate);
  const commit = useProject(s => s.commit);

  useEffect(() => {
    if (brand.logo) {
      getMedia(brand.logo).then(rec => {
        if (rec && rec.blob) {
          const url = URL.createObjectURL(rec.blob);
          setLogoUrl(url);
          return () => URL.revokeObjectURL(url);
        }
      });
    } else {
      setLogoUrl(null);
    }
  }, [brand.logo]);

  const updateBrand = (next: BrandData) => {
    setBrand(next);
    saveBrand(next);
  };

  const handleColorChange = (index: number, val: string) => {
    const colors = [...brand.colors];
    colors[index] = val;
    updateBrand({ ...brand, colors });
  };

  const handleRemoveColor = (index: number) => {
    const colors = brand.colors.filter((_, i) => i !== index);
    updateBrand({ ...brand, colors });
  };

  const handleAddColor = () => {
    if (brand.colors.length >= 5) return;
    const defaultColor = style.bg.c[0] || '#3b82f6';
    updateBrand({ ...brand, colors: [...brand.colors, defaultColor] });
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const name = await addFont(file);
      setBrand(loadBrand());
      toast(`Font "${name}" installed`);
    } catch (err) {
      toast('Could not load that font file');
    } finally {
      e.target.value = '';
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await addLogo(file);
      const next = loadBrand();
      setBrand(next);
      toast('Brand logo saved');
    } catch (err) {
      toast('Could not load that logo file');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyToProject = () => {
    mutate(s => ({
      ...s,
      style: applyBrand(s.style, brand),
    }));
    commit();
    toast('Brand kit applied to project');
  };

  const availableFonts = brandFonts(brand);

  return (
    <section className={`sec flat${open ? ' open' : ''}`} id="v-brand">
      <div className="sh" onClick={() => setOpen(!open)} style={{ cursor: 'pointer' }}>
        <span className="st">Brand kit</span>
        <span className="sub">Your colours, fonts and logo</span>
        <span className="chev" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
      </div>

      {open && (
        <div className="sb" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
          {/* Colors */}
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <label style={{ paddingTop: 4 }}>Colours</label>
            <div className="ctl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {brand.colors.map((c, i) => (
                <div
                  key={i}
                  className="bsw"
                  style={{
                    position: 'relative',
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    overflow: 'hidden',
                  }}
                >
                  <ColorPickerTrigger
                    value={c}
                    swatches={useUi.getState().customPalette}
                    title={`Brand colour ${i + 1}`}
                    className="cp-trigger-round"
                    onChangeSolid={hex => handleColorChange(i, hex)}
                  />
                  <button
                    type="button"
                    className="bx"
                    title="Remove colour"
                    onClick={() => handleRemoveColor(i)}
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -2,
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: 'var(--panel3)',
                      color: 'var(--text)',
                      border: '1px solid var(--line)',
                      opacity: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'opacity 0.15s',
                      padding: 0,
                    }}
                    onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                    onMouseLeave={e => (e.currentTarget.style.opacity = '0')}
                  >
                    <CloseIcon size={9} />
                  </button>
                </div>
              ))}
              {brand.colors.length < 5 && (
                <button
                  type="button"
                  className="ib ghost sm"
                  title="Add brand colour"
                  onClick={handleAddColor}
                  style={{ width: 28, height: 28, borderRadius: '50%', padding: 0 }}
                >
                  <PlusIcon />
                </button>
              )}
            </div>
          </div>

          {/* Heading Font */}
          <Select
            def={{
              type: 'select',
              path: 'brand.head',
              label: 'Headings',
              options: [
                { value: '', label: 'Template default' },
                ...availableFonts.map(f => ({ value: f, label: f })),
              ],
              def: '',
            }}
            value={brand.head}
            onChange={v => updateBrand({ ...brand, head: v })}
            onCommit={() => {}}
          />

          {/* Body / Labels Font */}
          <Select
            def={{
              type: 'select',
              path: 'brand.body',
              label: 'Labels',
              options: [
                { value: '', label: 'Template default' },
                ...availableFonts.map(f => ({ value: f, label: f })),
              ],
              def: '',
            }}
            value={brand.body}
            onChange={v => updateBrand({ ...brand, body: v })}
            onCommit={() => {}}
          />

          {/* Logo */}
          <div className="row">
            <label>Logo</label>
            <div className="ctl" style={{ gap: 8, alignItems: 'center' }}>
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Brand logo"
                  style={{
                    maxHeight: 28,
                    maxWidth: 48,
                    objectFit: 'contain',
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: 3,
                    padding: 2,
                  }}
                />
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleLogoUpload}
              />
              <button
                type="button"
                className="ib sm"
                onClick={() => logoInputRef.current?.click()}
              >
                <UploadIcon />
                {brand.logo ? 'Replace' : 'Upload'}
              </button>
              {brand.logo && (
                <button
                  type="button"
                  className="ib ghost sm"
                  title="Remove logo"
                  onClick={() => updateBrand({ ...brand, logo: '' })}
                >
                  <TrashIcon />
                </button>
              )}
            </div>
          </div>

          {/* Font upload button */}
          <input
            ref={fontInputRef}
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            hidden
            onChange={handleFontUpload}
          />
          <button
            type="button"
            className="ib"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => fontInputRef.current?.click()}
          >
            <UploadIcon /> Upload a font (TTF, OTF, WOFF)
          </button>

          {/* Apply button */}
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleApplyToProject}
          >
            Apply to this project
          </button>
        </div>
      )}
    </section>
  );
}
