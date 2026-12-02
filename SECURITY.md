# Security Policy

## Supported Versions

StreamGuard is currently in active pre-alpha setup and research prototyping. Security fixes are applied to the `main` branch.

| Version | Supported |
|---|---|
| `main` | Yes |

## Reporting a Vulnerability

Do **not** open a public GitHub issue for security vulnerabilities, exposed credentials, or sensitive data leaks.

Instead, report vulnerabilities privately via GitHub Security Advisories:

- **GitHub Security Advisories:** `https://github.com/MayankSharma-2812/streamguard/security/advisories/new`

Please include:

1. A clear description of the vulnerability and potential impact.
2. Steps to reproduce or a minimal proof-of-concept.
3. Affected files, endpoints, or dependencies.

## Data and Secret Handling Rules

- Never commit `.env` files, API keys, tokens, passwords, or private keys.
- Never commit raw sequencing datasets (`POD5`, `FAST5`, `FASTQ`, `FASTA`, `BAM`), human-derived genomic data, or private sample metadata.
- Never execute arbitrary shell commands from API inputs; bioinformatics tool adapters must use fixed executable paths, validated arguments, timeouts, and controlled working directories.
