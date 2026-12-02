# 08 — Data sources and dataset plan

## Primary sequencing datasets

### 1. Indian wastewater AMR surveillance — PRJNA1216731

NCBI BioProject: https://www.ncbi.nlm.nih.gov/bioproject/PRJNA1216731

NCBI describes this project as raw sequence reads from a multispecies wastewater metagenomic study. The record reports 138 SRA experiments, 138 BioSamples, approximately 57 Gbase and about 52,506 MB of SRA data. The study describes Nanopore sequencing of wastewater samples across Maharashtra and analysis of microbial diversity and AMR-associated markers.

**Use:** real-world AMR/metagenomic evaluation, organism composition, and sample-to-sample surveillance exploration.

**Caveats:** real-world truth labels may be incomplete; the sample design/metadata must be understood. Do not assume all resistance genes can be linked to a particular host from sample co-occurrence alone. Do not download the entire project initially.

### 2. ZymoBIOMICS Gut Microbiome Standard — PRJNA804004

NCBI BioProject: https://www.ncbi.nlm.nih.gov/bioproject/PRJNA804004

NCBI describes the BioProject as raw multispecies sequence reads for the ZymoBIOMICS Gut Microbiome Standard and reports 83 SRA experiments and approximately 193 Gbase (~0.1 TB). The record description includes Nanopore long reads (Kit 9 and Q20+); related records can also include other assays/platforms.

**Use:** controlled community evaluation, taxonomic composition, abundance estimates, long-read assembly, and strain-level method testing.

**Caveat:** do not assume every one of the 83 experiments is a Nanopore run. Inspect SRA experiment/run metadata and select the correct platform, library strategy, chemistry, and file type before download.

The Strainy paper identifies PRJNA804004 as a Nanopore mock-community dataset: https://www.nature.com/articles/s41592-024-02424-1.

### Download strategy

- Start with one small, clearly identified SRA run from the mock community.
- Record SRR accession, experiment accession, platform, library strategy, sample ID, file size, and download date.
- Use NCBI SRA Toolkit or an approved NCBI download method: https://github.com/ncbi/sra-tools.
- Store downloaded data outside Git.
- Verify checksums where supplied and compute local SHA-256.
- Preserve the original file and create separate derived artifacts.

## Supplementary / learning datasets

### DRIAMS

Kaggle: https://www.kaggle.com/datasets/drscarlat/driams  
Original data: https://datadryad.org/dataset/doi:10.5061/dryad.bzkh1899q

Useful for antibiotic susceptibility/mass-spectrometry learning and phenotype-related classification. It is **not raw Nanopore FASTQ/POD5**, so it is not an input dataset for the sequencing stream pipeline.

### Human Microbiome Project

Kaggle mirror (check its exact contents and provenance): https://www.kaggle.com/datasets/bbhatt001/human-microbiome-project  
Official portal: https://portal.hmpdacc.org/  
AWS open data: https://registry.opendata.aws/human-microbiome-project/

Useful for microbiome learning and taxonomic/community analysis. Confirm access status and data type for each selected sample; some human-associated data/metadata may be controlled or subject to additional requirements. Do not import personal identifiers.

### Tuberculosis Drug Resistance Kaggle competition

https://www.kaggle.com/c/tuberculosis-drug-resistance-prediction-emb

A mutation-feature/resistance-label task, not raw FASTQ. The competition may require invitation or access approval; do not assume it is open to every account.

## Dataset selection table

| Research purpose | Preferred source | Why |
|---|---|---|
| Controlled mixed microbial population | PRJNA804004 | Known mock-community design and long-read sequencing records |
| Real-world wastewater AMR | PRJNA1216731 | Nanopore wastewater metagenomic raw reads and sample metadata |
| Resistance phenotype learning | DRIAMS | Susceptibility labels, but different data modality |
| General microbiome concepts | HMP | Public microbiome resources, access varies by dataset |
| Mutation/resistance ML practice | TB Kaggle competition | Processed mutation features, not sequencing stream input |

## Data governance

- Keep source accession and license/terms in a dataset manifest.
- Do not assume public download means unrestricted redistribution.
- Do not upload raw datasets to public hosting or commit them to Git.
- Remove or avoid personal and sensitive metadata.
- Keep site labels coarse where possible; do not publish exact sensitive locations.
- Document exclusions and failed downloads.
