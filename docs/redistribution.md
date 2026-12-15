# Licensing and redistribution

The verified upstream Harness tag has an [MIT license](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/LICENSE). The repository contains neither the upstream ASAR nor the upstream preset or bundled Skill bodies. The build reads the local official installation and constructs a machine-local overlay. Obtain Electron, Cordis and the MCP runtime via the upstream distribution. Dependencies distributed with that installer have their own upstream notices and are excluded here.

The public source is the previously authored plugin with its small icon and locale resources, project scripts, synthetic fixtures, documentation, and reduced metrics. There are no npm dependencies. GitHub Actions resolves its first-party actions in CI. The repository applies no public license to the project-authored code pending the maintainer's decision. `UNLICENSED` is package metadata for that state. A public source review does not convey a reuse license.

The tracked-file audit checks the Git index for forbidden filenames, binaries, common credential patterns, local paths, raw logs and likely unredacted config. Manual review checks for personal/private configuration, endpoint details, request contents and third-party assets that a pattern scan cannot recognize. A local build archive contains machine-specific preset paths and stays private.
