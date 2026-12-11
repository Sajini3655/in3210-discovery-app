export const lightColors = {
  background: '#F8F4EA',
  surface: '#FFFCF5',
  tint: '#EEE4D0',
  border: '#E5DAC6',
  accent: '#79633E',
  text: '#25231C',
  muted: '#514837',
  onAccent: '#FFFFFF',
  pitch: '#30291D',
  onPitch: '#FFFFFF',
  onPitchMuted: '#E5D3B2',
  crestSurface: '#FFFCF5',
  crestInk: '#79633E',
  win: '#235532',
  winSurface: '#DAECDD',
  draw: '#544521',
  loss: '#782D37',
  lossSurface: '#F3DDE0',
};

export type ThemeColors = typeof lightColors;

export const darkColors: ThemeColors = {
  background: '#161814',
  surface: '#22251E',
  tint: '#343428',
  border: '#46483B',
  accent: '#D5B87C',
  text: '#F7F0E1',
  muted: '#C5BDAB',
  onAccent: '#251E13',
  pitch: '#28271F',
  onPitch: '#FFF9EE',
  onPitchMuted: '#DFCCAA',
  crestSurface: '#F5F0E3',
  crestInk: '#79633E',
  win: '#A5DFB7',
  winSurface: '#253F30',
  draw: '#E8D3A0',
  loss: '#F0B2B9',
  lossSurface: '#4A2D34',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const fontSize = { body: 16, title: 20, heading: 36 };
export const touchTarget = 48;
