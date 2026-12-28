// Single navigation source for GDG SRU Studio (Brand + ID Cards).
// Certificates live ONLY in Mission Control (/admin/#/certificates) — never duplicated here.
window.GDG_MODULES = [
    { id: 'brand', group: 'Brand', nav: 'Brand guide', title: 'Brand guide', href: '/brand-portal/brand.html', tint: 'blue', icon: 'brand',
      blurb: 'SRU naming rules, typography, Do/Don\'ts, and copyable color tokens.', words: 'naming typography fonts colors hex rgb cmyk pantone css tailwind' },
    { id: 'naming', group: 'Brand', nav: 'Naming', title: 'Naming checker', href: '/brand-portal/naming.html', tint: 'green', icon: 'naming',
      blurb: 'Verify chapter names, organizer titles, and #GDGOnCampus copy.', words: 'name title hashtag checker bio on campus' },
    { id: 'library', group: 'Assets', nav: 'Library', title: 'Asset library', href: '/brand-portal/library.html', tint: 'green', icon: 'library',
      blurb: 'Search, filter, and download official logos, banners, headers & docs.', words: 'logos banners headers blog email bevy landing download zip' },
    { id: 'badges', group: 'Assets', nav: 'Badges', title: 'Profile badges', href: '/brand-portal/badges.html', tint: 'yellow', icon: 'badges',
      blurb: 'Member, speaker, and organizer badges in PNG and SVG.', words: 'member speaker organizer developer profile badge social' },
    { id: 'templates', group: 'Assets', nav: 'Templates', title: 'Templates', href: '/brand-portal/templates.html', tint: 'red', icon: 'templates',
      blurb: 'Social, signage, swag & slide previews with editable Drive links.', words: 'social instagram twitter linkedin youtube poster signage tshirt sticker slides' },
    { id: 'editor', group: 'Create', nav: 'Editor', title: 'Asset editor', href: '/brand-portal/editor.html', tint: 'red', icon: 'edit',
      blurb: 'Editable SRU starter templates, event QR codes, masks & layers.', words: 'edit editor customize canvas design export png jpg webp qr' },
    { id: 'poster', group: 'Create', nav: 'Posters', title: 'Poster studio', href: '/brand-portal/poster.html', tint: 'yellow', icon: 'poster',
      blurb: 'Team reveal carousels (cover, solo, squad) with PNG/ZIP/PDF export.', words: 'poster carousel team reveal instagram slides members photo squad' },
    { id: 'letterhead', group: 'Create', nav: 'Letterhead', title: 'Letterhead studio', href: '/brand-portal/letterhead.html', tint: 'blue', icon: 'letter',
      blurb: 'Official A4 letterhead with dynamic signatories & one-click PDF.', words: 'letter letterhead official document signatory pdf a4 print' },
    { id: 'signature', group: 'Create', nav: 'Signature', title: 'Email signature', href: '/brand-portal/signature.html', tint: 'blue', icon: 'signature',
      blurb: 'SRU-prefilled Gmail & Outlook signature synced with Team Directory.', words: 'email gmail outlook signature' },
    { id: 'id_cards', nav: 'ID Cards', title: 'ID Card Studio', href: '/id-portal/', tint: 'yellow', icon: 'studio',
      blurb: 'Separate CR80 member ID cards, photos, QR & print PDFs.', words: 'id card member qr export print lanyard' }
];
