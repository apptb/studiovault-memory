# Multimodal ingest adapter — Phase 5

## Scope

- **Image**: CLIP embedding; raw-file pointer preserved.
- **Audio**: whisper.cpp or MLX-Whisper on Studio → transcript → text embed + raw-audio pointer.
- **Video**: deferred in this build; stub adapter shape only.

## Glasses voice-first forward hook

The audio ingest path must stay modular: a future Glasses voice-first config (see KG entity `fork_studiovault_glasses_20260417`) will plug a different pre-processor in front of the transcript step without changing the rest of the pipeline. Do not bake Glasses-specific logic here.

## Contract

```
ingest(asset: {path, type}) -> {embedding, text?, metadata}
```
