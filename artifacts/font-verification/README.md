# Pixel font verification

The old UI used Pixelify Sans (weights 400–700). Its angular, nearly closed numeral forms make 2 and 5 particularly ambiguous at small sizes; the issue is visible in the regular-weight specimens as well as the old bold specimens. Small fractional rasterization and text shadows can amplify the ambiguity.

The comparison uses the actual font assets at 12 and 16 CSS pixels, plus a larger desktop sample. The four candidates are Pixelify Sans, Galmuri11, VT323 and Pixel Operator. Galmuri11 was selected because its regular and bold faces keep digits distinct while preserving the compact, cozy pixel-art aesthetic. VT323 and Pixel Operator have narrower terminal-like forms at the same sizes.

Galmuri11 is loaded locally from @fontsource/galmuri11, including genuine 400 and 700 weights. Its SIL OFL 1.1 license is supplied by the package. Pixelify Sans and VT323 are comparison-only Fontsource assets (their packages contain their license texts). Pixel Operator is the original CC0 release by Jayvee Enaguas, distributed with its license in the parent artifacts directory. See [Galmuri upstream](https://github.com/quiple/galmuri), [VT323 upstream](https://github.com/phoikoi/VT323), and [Pixel Operator distribution](https://www.dafont.com/pixel-operator.font).

Numeric UI uses the CSS tabular-numeral feature where supported. Galmuri11's default 12px bold digit advances measure 8px except for 1 (5px), so the clock and playback controls reserve space as well. No synthetic weight or UI text-shadow is needed.

Desktop and mobile screenshots show the font in the bedroom, Date and Time, Start menu, Tigerfy, TigerTube, Atmosphere Settings and the existing scrapbook. The test uses 1280×800 and 390×844 CSS viewport sizes, checks that Galmuri11 is active, and checks whole-page horizontal overflow.
