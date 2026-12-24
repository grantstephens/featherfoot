import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import App from './App';
import { openNodeSqlite } from './storage/nodeSqlite';
import { SqliteStore } from './storage/SqliteStore';

jest.mock('./storage/openStore');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { openStore } = require('./storage/openStore') as { openStore: jest.Mock };

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const useColorScheme = require('react-native/Libraries/Utilities/useColorScheme').default as jest.Mock;

jest.mock('./platform/motion');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { startMotion } = require('./platform/motion') as { startMotion: jest.Mock };

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn().mockResolvedValue(undefined),
  deactivateKeepAwake: jest.fn().mockResolvedValue(undefined),
}));

test('shows the three tabs once the store opens', async () => {
  openStore.mockResolvedValue(await SqliteStore.open(openNodeSqlite(':memory:')));
  await render(<App />);
  // Queried by testID, not text: a text query for 'Stats' risks matching
  // something a screen itself renders, where a tab button's testID cannot.
  await waitFor(() => expect(screen.getByTestId('tab-Drive')).toBeTruthy());
  expect(screen.getByTestId('tab-Stats')).toBeTruthy();
  expect(screen.getByTestId('tab-Settings')).toBeTruthy();
});

test('a store that fails to open shows an error, not a blank screen', async () => {
  openStore.mockRejectedValue(new Error('disk full'));
  await render(<App />);
  await waitFor(() => expect(screen.getByText('disk full')).toBeTruthy());
});

// Android's scheduled dark theme flips at sunset, often mid-drive.
test('a running drive survives the phone switching between light and dark', async () => {
  const stop = jest.fn();
  startMotion.mockResolvedValue({ stop });
  openStore.mockResolvedValue(await SqliteStore.open(openNodeSqlite(':memory:')));
  const view = await render(<App />);
  await waitFor(() => expect(screen.getByTestId('drive-start')).toBeTruthy());
  await fireEvent.press(screen.getByTestId('drive-start'));
  await waitFor(() => expect(screen.getByTestId('drive-stop')).toBeTruthy());

  useColorScheme.mockReturnValue('dark');
  await view.rerender(<App />);

  expect(screen.getByTestId('drive-stop')).toBeTruthy();
  expect(stop).not.toHaveBeenCalled();
});
