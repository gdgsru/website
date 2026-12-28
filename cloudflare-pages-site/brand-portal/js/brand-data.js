// Values transcribed from the GDG On Campus brand guide (Color Swatches, RGB and CMYK slides).
(function () {
  const GDG = (window.GDG = window.GDG || {});
  const c = (name, hex, pantone, cmyk) => ({ name, hex, pantone, cmyk });
  GDG.palette = [
    { id: 'core', title: 'Core colors', note: 'The four Google colors. Start here.', colors: [
      c('Blue 500', '#4285f4', 'PANTONE 2195 U', 'C88 M45 Y0 K0'),
      c('Green 500', '#34a853', 'PANTONE 2257 C', 'C76 M0 Y87 K0'),
      c('Yellow 600', '#f9ab00', 'PANTONE 129 C', 'C0 M25 Y100 K0'),
      c('Red 500', '#ea4335', 'PANTONE 032 U', 'C0 M90 Y88 K0')] },
    { id: 'halftones', title: 'Halftones', note: 'Brighter, lighter versions for illustration and accents.', colors: [
      c('Halftone Blue', '#57caff', 'PANTONE 2190 C', 'C67 M8 Y0 K0'),
      c('Halftone Green', '#5cdb6d', 'PANTONE 2283 C', 'C30 M0 Y66 K0'),
      c('Halftone Yellow', '#ffd427', 'PANTONE 115 C', 'C0 M7 Y100 K0'),
      c('Halftone Red', '#ff7daf', 'PANTONE 2037 C', 'C1 M48 Y0 K0')] },
    { id: 'pastels', title: 'Pastels', note: 'Background fields.', colors: [
      c('Pastel Blue', '#c3ecf6', 'PANTONE 635 C', 'C28 M0 Y1 K0'),
      c('Pastel Green', '#ccf6c5', 'PANTONE 2253 C', 'C15 M0 Y15 K0'),
      c('Pastel Yellow', '#ffe7a5', 'PANTONE 7401 C', 'C0 M3 Y40 K0'),
      c('Pastel Red', '#f8d8d8', 'PANTONE 698 C', 'C1 M14 Y3 K0')] },
    { id: 'grayscale', title: 'Grayscale', note: 'Text and neutral surfaces.', colors: [
      c('Off White', '#f0f0f0', '', 'C6 M4 Y4 K2'),
      c('Black 02', '#1e1e1e', '', 'C0 M0 Y0 K90')] },
  ];
  GDG.allColors = () => GDG.palette.flatMap((g) => g.colors.map((x) => ({ ...x, group: g.title })));
  GDG.hexToRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  GDG.rgbString = (hex) => GDG.hexToRgb(hex).join(', ');
  GDG.lum = (hex) => GDG.hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  GDG.contrast = (a, b) => { const la = GDG.lum(a), lb = GDG.lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  GDG.cssVars = () => ':root {\n' + GDG.allColors().map((x) => `  --gdg-${x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}: ${x.hex};`).join('\n') + '\n}\n';
  GDG.links = {
    fonts: 'https://drive.google.com/drive/u/1/folders/1fP5RS085EE08Xtyx8Z9PuGss2ABnXUmF',
    colors: 'https://drive.google.com/drive/folders/1gKZu9ISXnMxHtPzuYgtDQV3tdD3h3E0J?resourcekey=0-eIZVht_nSxV5ZkZsLZCDlg&usp=drive_link',
    deck: 'https://drive.google.com/drive/folders/1saj4K5tChoEzqNfSBQOhe72poxzVQcnW?usp=sharing',
  };
})();
