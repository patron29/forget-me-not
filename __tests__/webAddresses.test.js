import { getPathFromState, getStateFromPath } from '@react-navigation/native';
import { linking } from '../App';
import vercel from '../vercel.json';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const { Main, ...pages } = linking.config.screens;
const addresses = [
  ...Object.keys(Main.screens).map((tab) => `/Main/${tab}`),
  ...Object.keys(pages).map((page) => `/${page}`),
];
// Reads the one form vercel.json uses: "/folder/:name(One|Two)".
const served = vercel.rewrites.flatMap(({ source }) => {
  const [, folder, names] = source.match(/^(.*\/):\w+\(([\w|]+)\)$/);
  return names.split('|').map((name) => folder + name);
});

it('serves the app at the address of every screen, and nowhere else', () => {
  expect(served.sort()).toEqual([...addresses].sort());
  vercel.rewrites.forEach((r) => expect(r.destination).toBe('/index.html'));
});

it.each(addresses)('%s opens its own screen', (address) => {
  const state = getStateFromPath(address, linking.config);
  let route = state.routes.at(-1);
  while (route.state) route = route.state.routes.at(-1);
  expect(route.name).toBe(address.split('/').at(-1));
  expect(getPathFromState(state, linking.config)).toBe(address);
});

it('keeps the tabs behind a page opened by its address, so Back works', () => {
  expect(getStateFromPath('/Privacy', linking.config).routes.map((r) => r.name)).toEqual(['Main', 'Privacy']);
});

it('leaves the phone app alone', () => {
  expect(linking.enabled).toBe(false);
});
