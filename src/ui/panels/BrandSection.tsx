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
import { Section } from '../controls/Section';
import { ColorPickerTrigger } from '../controls/color-picker';
import { useUi } from '../../state/uiStore';

export function BrandSection() {
  const [brand, setBrand] = useState<BrandData>(loadBrand());
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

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
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const defaultColor = style.bg.c[0] || accent || '#0055ff';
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
    <Section id="v-brand" title="Brand kit" subtitle="Your colours, fonts and logo" flat>
      <div className="brand-sb">
          {/* Colors */}
          <div className="row brand-colors-row">
            <label className="brand-colors-lbl">Colours</label>
            <div className="ctl brand-colors-ctl">
              {brand.colors.map((c, i) => (
                <div key={i} className="bsw brand-swatch">
                  <ColorPickerTrigger
                    value={c}
                    swatches={useUi.getState().customPalette}
                    title={`Brand colour ${i + 1}`}
                    className="cp-trigger-round"
                    onChangeSolid={hex => handleColorChange(i, hex)}
                  />
                  <button
                    type="button"
                    className="bx brand-swatch-rm"
                    title="Remove colour"
                    onClick={() => handleRemoveColor(i)}
                  >
                    <CloseIcon size={9} />
                  </button>
                </div>
              ))}
              {brand.colors.length < 5 && (
                <button
                  type="button"
                  className="ib ghost sm brand-add-btn"
                  title="Add brand colour"
                  onClick={handleAddColor}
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
            <div className="ctl brand-logo-ctl">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Brand logo"
                  className="brand-logo-img"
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
            className="ib panel-full-center"
            onClick={() => fontInputRef.current?.click()}
          >
            <UploadIcon /> Upload a font (TTF, OTF, WOFF)
          </button>

          {/* Apply button */}
          <button
            type="button"
            className="btn-primary panel-full-center"
            onClick={handleApplyToProject}
          >
            Apply to this project
          </button>
      </div>
    </Section>
  );
}
