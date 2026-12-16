import { createTheme } from '@mui/material/styles';

export const C = {
  ink: '#0f172a', sub: '#475569', mute: '#94a3b8', line: '#e2e8f0', bg: '#f6f7f9',
  brand: '#0b5cff', brandSoft: '#e8efff', red: '#d92d20', redSoft: '#fdecea',
  amber: '#b54708', amberSoft: '#fef4e6', green: '#067647', greenSoft: '#e7f6ec', violet: '#6941c6', violetSoft: '#f1ecfd',
};

export const theme = createTheme({
  palette: { mode: 'light', primary: { main: C.brand }, secondary: { main: C.ink },
    background: { default: C.bg, paper: '#fff' }, text: { primary: C.ink, secondary: C.sub }, divider: C.line },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.02em' }, h5: { fontWeight: 700, letterSpacing: '-0.015em' },
    h6: { fontWeight: 650, letterSpacing: '-0.01em' }, button: { textTransform: 'none', fontWeight: 600 },
    body2: { fontSize: 13.5 },
  },
  sidebar: { width: 256, closedWidth: 64 },
  components: {
    MuiAppBar: { styleOverrides: { root: { background: '#fff', color: C.ink, boxShadow: 'none', borderBottom: `1px solid ${C.line}` } } },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: C.line } } },
    MuiCard: { styleOverrides: { root: { border: `1px solid ${C.line}`, boxShadow: '0 1px 2px rgba(16,24,40,.04)' } } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 8 } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, fontSize: 12, height: 24, borderRadius: 6 } } },
    MuiTableCell: { styleOverrides: {
      root: { borderColor: C.line, fontSize: 13.5, padding: '12px 16px' },
      head: { fontSize: 11.5, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '.04em', background: '#fafbfc' } } },
    MuiTableRow: { styleOverrides: { root: { '&.MuiTableRow-hover:hover': { background: '#f8faff' } } } },
    MuiFilledInput: { styleOverrides: { root: { borderRadius: 8, background: '#fff', border: `1px solid ${C.line}`,
      '&:before,&:after': { display: 'none' }, '&:hover': { background: '#fff' }, '&.Mui-focused': { background: '#fff', borderColor: C.brand } } } },
    RaLayout: { styleOverrides: { root: { '& .RaLayout-content': { padding: '24px 32px', background: C.bg, minWidth: 0,
      '@media (max-width: 899.95px)': { padding: '16px 12px' } } } } },
    RaSidebar: { styleOverrides: { root: { '& .RaSidebar-fixed': { background: '#fff', borderRight: `1px solid ${C.line}`, paddingTop: 12 } } } },
    RaMenuItemLink: { styleOverrides: { root: { margin: '2px 10px', borderRadius: 8, fontWeight: 550, color: C.sub,
      '&.RaMenuItemLink-active': { background: C.brandSoft, color: C.brand, '& .RaMenuItemLink-icon': { color: C.brand } } } } },
    RaList: { styleOverrides: { root: { '& .RaList-main': { minWidth: 0 }, '& .RaList-content': { border: `1px solid ${C.line}`, borderRadius: 12, overflow: 'hidden' },
      '& .MuiTablePagination-root, & .MuiTablePagination-toolbar': { minWidth: 0, overflow: 'hidden' } } } },
    RaShow: { styleOverrides: { root: { '& .RaShow-card': { border: 'none', background: 'transparent', boxShadow: 'none' } } } },
  },
});
