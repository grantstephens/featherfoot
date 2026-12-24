import { darkTheme, lightTheme } from './theme';

// Paper's default elevation colours are tinted with its own purple, which the
// cards and the navigation bar would show in an otherwise green app.
test.each([
  ['light', lightTheme],
  ['dark', darkTheme],
])('%s elevated surfaces are tinted from the green seed', (_name, theme) => {
  const { elevation } = theme.colors;
  for (const color of [elevation.level1, elevation.level2, elevation.level3, elevation.level4, elevation.level5]) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r!);
    expect(g).toBeGreaterThan(b!);
  }
});
