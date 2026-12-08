const shapes={
 marker:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
 target:'<circle cx="12" cy="12" r="7.4"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.4"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m3 17 5-5 4 3 4-6 5 6"/>',
 timer:'<circle cx="12" cy="14" r="8"/><path d="M12 14V9m-3-7h6m-3 0v3m6 2 2-2"/>',
 award:'<path d="M8 3h8v5a4 4 0 0 1-8 0zm0 2H4v2a4 4 0 0 0 5 4m7-6h4v2a4 4 0 0 1-5 4m-3 1v6m-5 2h10"/>',
 book:'<path d="M3 4h5c2 0 3 1 4 2 1-1 2-2 4-2h5v15h-5c-2 0-3 1-4 2-1-1-2-2-4-2H3zM12 6v15"/>',
 map:'<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zm6-3v15m8-12v15"/>',
 expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',small:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
 history:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v6l4 2"/>',chevron:'<path d="m9 5 7 7-7 7"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',flag:'<path d="M4 22V3c5-4 10 3 16-1v11c-6 4-11-3-16 1"/>',
 check:'<path d="m4 13 5 5L20 6"/>', info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-11v1"/>',edit:'<path d="m4 16-1 5 5-1L20 8l-4-4zM13 7l4 4"/>',
 mountain:'<path d="m2 19 7-12 4 6 3-4 6 10z"/>',layers:'<path d="m3 7 9-5 9 5-9 5zm0 5 9 5 9-5m-18 5 9 5 9-5"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m16 7-2.5 6.5L7 17l3.5-7z"/>',
 reset:'<path d="M3 4v6h6m-6 0a9 9 0 1 1 2 9"/>'
}
export const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(shapes[name]||shapes.marker)+'</svg>'

