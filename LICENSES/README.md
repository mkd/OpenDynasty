# Release preparation

Distribute these unmodified English texts alongside [the licensing policy](../LICENSE.md), [art credits](../docs/art.md) and [music notes](../docs/audio.md).

| File | Publisher's original |
| --- | --- |
| [AGPL-3.0-only.txt](AGPL-3.0-only.txt) | [Free Software Foundation](https://www.gnu.org/licenses/agpl-3.0.txt) |
| [CC-BY-SA-4.0.txt](CC-BY-SA-4.0.txt) | [Creative Commons](https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt) |

At release time download `source.zip` from each host. Unpack it and run `node --test tests/licenses.test.mts` from the directory containing `package.json`. This checks both files against the publisher downloads and confirms the credits are present. Check third-party notices and verify that the source link from the hosted application resolves to its exact build.
