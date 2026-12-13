# Release preparation

Include both unmodified English license texts in source and release packages. To retrieve a missing text from its publisher, run the relevant command at the repository root.

```sh
curl --fail --location --proto '=https' --proto-redir '=https' --remove-on-error \
  https://www.gnu.org/licenses/agpl-3.0.txt -o LICENSES/AGPL-3.0-only.txt
curl --fail --location --proto '=https' --proto-redir '=https' --remove-on-error \
  https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt -o LICENSES/CC-BY-SA-4.0.txt
```

Verify that each file contains the full legal text for the version in [the licensing policy](../LICENSE.md), including the closing sections. Check the files into source control. Include the relevant third-party notices in the release and verify that the source link from the hosted application resolves to its exact build.
