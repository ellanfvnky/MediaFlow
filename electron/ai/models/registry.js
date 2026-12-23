'use strict'

const MODEL_REGISTRY = [
  // --- VOCALS: Music and vocals ---
  {
    id: "vocal_mel_deux",
    name: "Mel-RoFormer Deux (becruily)",
    filename: "becruily_deux.ckpt",
    expectedSizeMB: 415,
    category: "Vocals",
    subcategory: "Music and vocals",
    backend: "audio-separator",
    stems: ["Vocals", "Instrumental"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/becruily/mel-band-roformer-deux/resolve/main/becruily_deux.ckpt",
      yamlFilename: "config_deux_becruily.yaml",
      yamlUrl: "https://huggingface.co/becruily/mel-band-roformer-deux/resolve/main/config_deux_becruily.yaml"
    }
  },
  { id: "vocal_bs_inst_res", name: "BS-RoFormer Inst Resurrection (unwa)", filename: "bs_roformer_instrumental_resurrection_unwa.ckpt", expectedSizeMB: 195, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_bs_voc_res", name: "BS-RoFormer Vocals Resurrection (unwa)", filename: "bs_roformer_vocals_resurrection_unwa.ckpt", expectedSizeMB: 195, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_mel_beta6x", name: "Mel-RoFormer Big Beta 6X (unwa)", filename: "melband_roformer_big_beta6x.ckpt", expectedSizeMB: 1629, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_mel_beta5e", name: "Mel-RoFormer Big Beta 5e (unwa)", filename: "melband_roformer_big_beta5e.ckpt", expectedSizeMB: 1411, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_gabox_fvx", name: "Mel-RoFormer (Gabox FVX)", filename: "mel_band_roformer_instrumental_fvx_gabox.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_music_vocals", name: "Mel-RoFormer (Gabox V8)", filename: "mel_band_roformer_instrumental_fv8_gabox.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_becruily_voc", name: "Mel-RoFormer Vocals (becruily)", filename: "mel_band_roformer_vocals_becruily.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_becruily_inst", name: "Mel-RoFormer Inst (becruily)", filename: "mel_band_roformer_instrumental_becruily.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_bsroformer", name: "BS-RoFormer (Viperx 1297)", filename: "model_bs_roformer_ep_317_sdr_12.9755.ckpt", expectedSizeMB: 610, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_mdx23c", name: "MDX23C-8KFFT-InstVoc HQ", filename: "MDX23C-8KFFT-InstVoc_HQ.ckpt", expectedSizeMB: 427, category: "Vocals", subcategory: "Music and vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },

  // --- VOCALS: Keep backing vocals (Karaoke) ---
  { id: "vocal_karaoke_anvuew", name: "BS-RoFormer Karaoke (anvuew)", filename: "bs_roformer_karaoke_anvuew.ckpt", expectedSizeMB: 195, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_karaoke_becruily", name: "Mel-RoFormer Karaoke (becruily)", filename: "mel_band_roformer_karaoke_becruily.ckpt", expectedSizeMB: 1639, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_karaoke_frazer", name: "BS-RoFormer Karaoke (frazer-becruily)", filename: "bs_roformer_karaoke_frazer_becruily.ckpt", expectedSizeMB: 195, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_karaoke_gabox2", name: "Mel-RoFormer Karaoke V2 (Gabox)", filename: "mel_band_roformer_karaoke_gabox_v2.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_karaoke_aufr33", name: "Mel-RoFormer Karaoke (Aufr33-Viperx)", filename: "mel_band_roformer_karaoke_aufr33_viperx_sdr_10.1956.ckpt", expectedSizeMB: 871, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_karaoke_mdx2", name: "MDX (Kar) v2", filename: "UVR_MDXNET_KARA_2.onnx", expectedSizeMB: 50, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_keep_bv", name: "UVR-BVE 4B", filename: "UVR-BVE-4B_SN-44100-2.pth", expectedSizeMB: 214, category: "Vocals", subcategory: "Keep backing vocals", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },

  // --- VOCALS: Isolate b.v. (Extract backing vocals) ---
  { id: "vocal_isolate_bv_anvuew", name: "BS-RoFormer Karaoke (anvuew)", filename: "bs_roformer_karaoke_anvuew.ckpt", expectedSizeMB: 195, category: "Vocals", subcategory: "Isolate b.v.", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_isolate_bv_becruily", name: "Mel-RoFormer Karaoke (becruily)", filename: "mel_band_roformer_karaoke_becruily.ckpt", expectedSizeMB: 1639, category: "Vocals", subcategory: "Isolate b.v.", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },
  { id: "vocal_isolate_bv", name: "UVR-BVE 4B", filename: "UVR-BVE-4B_SN-44100-2.pth", expectedSizeMB: 214, category: "Vocals", subcategory: "Isolate b.v.", backend: "audio-separator", stems: ["Vocals", "Instrumental"], enabled: true },

  // --- INSTRUMENTS ---
  {
    id: "inst_bass_bsr",
    name: "BS-RoFormer Bass (Xlancer)",
    desc: "Bass, other (new model)",
    filename: "bs_bass_xlancer.ckpt",
    expectedSizeMB: 195,
    category: "Instruments",
    subcategory: "Bass",
    backend: "audio-separator",
    stems: ["Bass", "Other"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/noblebarkrr/mvsepless_resources/resolve/main/bs_roformer/bs_bass_xlancer.ckpt",
      yamlUrl: "https://huggingface.co/noblebarkrr/mvsepless_resources/resolve/main/bs_roformer/bs_bass_xlancer_config.yaml",
      yamlFilename: "bs_bass_xlancer_config.yaml",
    }
  },
  { id: "inst_bass_ft", name: "Demucs v4 (Fine-Tuned)", desc: "Bass, drums, vocals, other", filename: "htdemucs_ft.yaml", expectedSizeMB: 320, category: "Instruments", subcategory: "Bass", backend: "audio-separator", stems: ["Bass", "Other"], enabled: true },
  { id: "inst_bass_a", name: "Kuielab Bass A (MDX)", desc: "Bass, other (fast)", filename: "kuielab_a_bass.onnx", expectedSizeMB: 28, category: "Instruments", subcategory: "Bass", backend: "audio-separator", stems: ["Bass", "Other"], enabled: true },
  { id: "inst_bass_b", name: "Kuielab Bass B (MDX)", desc: "Bass, other (fast)", filename: "kuielab_b_bass.onnx", expectedSizeMB: 28, category: "Instruments", subcategory: "Bass", backend: "audio-separator", stems: ["Bass", "Other"], enabled: true },
  {
    id: "inst_drums_bsr",
    name: "BS-RoFormer Drums (gilliaan)",
    desc: "Drums, other (full mix)",
    filename: "gilliaan_bsroformer_drums_v1.ckpt",
    expectedSizeMB: 289,
    category: "Instruments",
    subcategory: "Drums",
    backend: "audio-separator",
    stems: ["Drums", "Other"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/gilliaan/Stem-Separation-Models/resolve/main/Drums/BandSplitRoformer/gilliaan_bsroformer_drums_v1.ckpt",
      yamlUrl: "https://huggingface.co/gilliaan/Stem-Separation-Models/resolve/main/Drums/BandSplitRoformer/gilliaan_bsroformer_drums_v1.yaml",
      yamlFilename: "gilliaan_bsroformer_drums_v1.yaml",
    }
  },
  { id: "inst_drums_ft", name: "Demucs v4 (Fine-Tuned)", desc: "Drums, bass, vocals, other", filename: "htdemucs_ft.yaml", expectedSizeMB: 320, category: "Instruments", subcategory: "Drums", backend: "audio-separator", stems: ["Drums", "Other"], enabled: true },
  { id: "inst_drums_a", name: "Kuielab Drums A (MDX)", desc: "Drums, other (fast)", filename: "kuielab_a_drums.onnx", expectedSizeMB: 28, category: "Instruments", subcategory: "Drums", backend: "audio-separator", stems: ["Drums", "Other"], enabled: true },
  {
    id: "inst_guitar_mel",
    name: "Mel-RoFormer Guitar (becruily)",
    desc: "Guitar, other (new model)",
    filename: "becruily_guitar.ckpt",
    expectedSizeMB: 43,
    category: "Instruments",
    subcategory: "Guitar",
    backend: "audio-separator",
    stems: ["Guitar", "Other"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/becruily/mel-band-roformer-guitar/resolve/main/becruily_guitar.ckpt",
      yamlUrl: "https://huggingface.co/becruily/mel-band-roformer-guitar/resolve/main/config_guitar_becruily.yaml",
      yamlFilename: "config_guitar_becruily.yaml",
    }
  },
  { id: "inst_guitar_sw", name: "BS-RoFormer SW (6-Stem)", desc: "Guitar, vocals, drums, bass, piano, other", filename: "BS-Roformer-SW.ckpt", expectedSizeMB: 667, category: "Instruments", subcategory: "Guitar", backend: "audio-separator", stems: ["Guitar", "Other"], enabled: true },
  { id: "inst_guitar_ht6", name: "Demucs v4 (6-Stem)", desc: "Guitar, vocals, drums, bass, piano, other", filename: "htdemucs_6s.yaml", expectedSizeMB: 51, category: "Instruments", subcategory: "Guitar", backend: "audio-separator", stems: ["Guitar", "Other"], enabled: true },
  { id: "inst_piano_sw", name: "BS-RoFormer SW (6-Stem)", filename: "BS-Roformer-SW.ckpt", expectedSizeMB: 667, category: "Instruments", subcategory: "Piano", backend: "audio-separator", stems: ["Piano", "Other"], enabled: true },
  { id: "inst_piano_ht6", name: "HTDemucs 6-Stem", filename: "htdemucs_6s.yaml", expectedSizeMB: 51, category: "Instruments", subcategory: "Piano", backend: "audio-separator", stems: ["Piano", "Other"], enabled: true },
  {
    id: "inst_splitter_zft",
    name: "BS-RoFormer (by ZFTurbo)",
    desc: "Bass, drums, vocals, other",
    filename: "model_bs_roformer_ep_17_sdr_9.6568.ckpt",
    expectedSizeMB: 503,
    category: "Instruments",
    subcategory: "Splitter",
    backend: "audio-separator",
    stems: ["Drums", "Bass", "Other", "Vocals"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://github.com/ZFTurbo/Music-Source-Separation-Training/releases/download/v1.0.12/model_bs_roformer_ep_17_sdr_9.6568.ckpt",
      yamlFilename: "config_bs_roformer_384_8_2_485100.yaml",
      yamlUrl: "https://github.com/ZFTurbo/Music-Source-Separation-Training/releases/download/v1.0.12/config_bs_roformer_384_8_2_485100.yaml"
    }
  },
  { id: "inst_splitter_sw", name: "BS-RoFormer 6-stems SW", desc: "Vocals, drums, bass, guitar, piano, other", filename: "BS-Roformer-SW.ckpt", expectedSizeMB: 667, category: "Instruments", subcategory: "Splitter", backend: "audio-separator", stems: ["Vocals", "Drums", "Bass", "Guitar", "Piano", "Other"], enabled: true },
  { id: "inst_splitter_ft", name: "Demucs v4 (Fine-Tuned)", desc: "Bass, drums, vocals, other", filename: "htdemucs_ft.yaml", expectedSizeMB: 320, category: "Instruments", subcategory: "Splitter", backend: "audio-separator", stems: ["Vocals", "Drums", "Bass", "Other"], enabled: true },
  { id: "inst_splitter_6s", name: "Demucs v4 (6-Stem)", desc: "Vocals, drums, bass, guitar, piano, other", filename: "htdemucs_6s.yaml", expectedSizeMB: 51, category: "Instruments", subcategory: "Splitter", backend: "audio-separator", stems: ["Vocals", "Drums", "Bass", "Guitar", "Piano", "Other"], enabled: true },
  { id: "inst_splitter", name: "Demucs v4", desc: "Bass, drums, vocals, other", filename: "htdemucs.yaml", expectedSizeMB: 80, category: "Instruments", subcategory: "Splitter", backend: "audio-separator", stems: ["Vocals", "Drums", "Bass", "Other"], enabled: true },
  { id: "inst_splitter_drumsep", name: "DrumSep (MDX23C)", desc: "Kick, snare, toms, hh, ride, crash", filename: "MDX23C-DrumSep-aufr33-jarredou.ckpt", expectedSizeMB: 417, category: "Instruments", subcategory: "Splitter", backend: "audio-separator", stems: ["Kick", "Snare", "Toms", "HH", "Ride", "Crash"], enabled: true },
  { id: "inst_wind", name: "UVR Wind / Saxophone (17_HP)", filename: "17_HP-Wind_Inst-UVR.pth", expectedSizeMB: 213, category: "Instruments", subcategory: "Wind", backend: "audio-separator", stems: ["Wind", "Other"], enabled: true },

  // --- ENHANCEMENT ---
  {
    id: "enh_dereverb_bs_anvuew",
    name: "BS-RoFormer De-Reverb (anvuew)",
    desc: "New model • Clean, Reverb",
    filename: "dereverb_bs_roformer_anvuew_sdr_22.5050.ckpt",
    expectedSizeMB: 195,
    category: "Enhancement",
    subcategory: "De-echo / de-reverb",
    backend: "audio-separator",
    stems: ["Clean", "Reverb"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/anvuew/dereverb_bs_roformer/resolve/main/dereverb_bs_roformer_anvuew_sdr_22.5050.ckpt",
      yamlUrl: "https://huggingface.co/anvuew/dereverb_bs_roformer/resolve/main/config.yaml",
      yamlFilename: "dereverb_bs_roformer_anvuew.yaml",
    }
  },
  {
    id: "enh_dereverb_room_anvuew",
    name: "De-Reverb Room (anvuew)",
    desc: "Room reverb removal • Clean, Reverb",
    filename: "dereverb_room_anvuew_sdr_13.7432.ckpt",
    expectedSizeMB: 113,
    category: "Enhancement",
    subcategory: "De-echo / de-reverb",
    backend: "audio-separator",
    stems: ["Clean", "Reverb"],
    enabled: true,
    customDownload: {
      ckptUrl: "https://huggingface.co/anvuew/dereverb_room/resolve/main/dereverb_room_anvuew_sdr_13.7432.ckpt",
      yamlUrl: "https://huggingface.co/anvuew/dereverb_room/resolve/main/dereverb_room_anvuew.yaml",
      yamlFilename: "dereverb_room_anvuew.yaml",
    }
  },
  { id: "enh_dereverb_sucial", name: "De-Reverb & De-Echo V2 (Sucial)", desc: "Remove reverb and echo from vocals", filename: "dereverb-echo_mel_band_roformer_sdr_13.4843_v2.ckpt", expectedSizeMB: 435, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Echo"], enabled: true },
  { id: "enh_dereverb_anvuew", name: "Mel-RoFormer De-Reverb (anvuew)", desc: "Remove reverb from vocals", filename: "dereverb_mel_band_roformer_anvuew_sdr_19.1729.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_dereverb_anvuew_la", name: "Mel-RoFormer De-Reverb LA (anvuew)", desc: "Less Aggressive • Clean, Reverb", filename: "dereverb_mel_band_roformer_less_aggressive_anvuew_sdr_18.8050.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_dereverb_anvuew_mono", name: "Mel-RoFormer De-Reverb Mono (anvuew)", desc: "Mono • Clean, Reverb", filename: "dereverb_mel_band_roformer_mono_anvuew.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_dereverb_fused", name: "Mel-RoFormer De-Reverb-Echo Fused (Sucial)", desc: "Fused • Clean, Echo/Reverb", filename: "dereverb_echo_mbr_fused.ckpt", expectedSizeMB: 435, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Echo"], enabled: true },
  { id: "enh_dereverb_big", name: "Mel-RoFormer De-Reverb Big (Sucial)", desc: "Big • Clean, Reverb", filename: "dereverb_big_mbr_ep_362.ckpt", expectedSizeMB: 435, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_dereverb_bs", name: "BS-RoFormer De-Reverb", desc: "Clean, Reverb", filename: "deverb_bs_roformer_8_384dim_10depth.ckpt", expectedSizeMB: 345, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_dereverb_mdx23c", name: "MDX23C De-Reverb (aufr33-jarredou)", desc: "Clean, Reverb", filename: "MDX23C-De-Reverb-aufr33-jarredou.ckpt", expectedSizeMB: 427, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_deecho", name: "UVR DeEcho DeReverb", desc: "Clean, Echo/Reverb", filename: "UVR-DeEcho-DeReverb.pth", expectedSizeMB: 213, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Echo"], enabled: true },
  { id: "enh_deecho_normal", name: "UVR De-Echo Normal (FoxJoy)", desc: "Clean, Echo", filename: "UVR-De-Echo-Normal.pth", expectedSizeMB: 121, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Echo"], enabled: true },
  { id: "enh_deecho_aggr", name: "UVR De-Echo Aggressive (FoxJoy)", desc: "Clean, Echo", filename: "UVR-De-Echo-Aggressive.pth", expectedSizeMB: 121, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Echo"], enabled: true },
  { id: "enh_dereverb_uvr", name: "UVR De-Reverb (aufr33-jarredou)", desc: "Clean, Reverb", filename: "UVR-De-Reverb-aufr33-jarredou.pth", expectedSizeMB: 56, category: "Enhancement", subcategory: "De-echo / de-reverb", backend: "audio-separator", stems: ["Clean", "Reverb"], enabled: true },
  { id: "enh_decrowd_roformer", name: "Mel-RoFormer Crowd (Aufr33-Viperx)", filename: "mel_band_roformer_crowd_aufr33_viperx_sdr_8.7144.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-crowd", backend: "audio-separator", stems: ["Clean", "Crowd"], enabled: true },
  { id: "enh_decrowd", name: "UVR MDX Crowd HQ 1", filename: "UVR-MDX-NET_Crowd_HQ_1.onnx", expectedSizeMB: 56, category: "Enhancement", subcategory: "De-crowd", backend: "audio-separator", stems: ["Clean", "Crowd"], enabled: true },
  { id: "enh_denoise", name: "Mel-RoFormer De-Noise (Aufr33)", filename: "denoise_mel_band_roformer_aufr33_sdr_27.9959.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-noise", backend: "audio-separator", stems: ["Clean", "Noise"], enabled: true },
  { id: "enh_denoise_aggr", name: "Mel-RoFormer De-Noise Aggr (Aufr33)", filename: "denoise_mel_band_roformer_aufr33_aggr_sdr_27.9768.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-noise", backend: "audio-separator", stems: ["Clean", "Noise"], enabled: true },
  { id: "enh_denoise_gabox", name: "Mel-RoFormer Denoise-Debleed (Gabox)", filename: "mel_band_roformer_denoise_debleed_gabox.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "De-noise", backend: "audio-separator", stems: ["Clean", "Noise"], enabled: true },
  { id: "enh_denoise_uvr", name: "UVR DeNoise", filename: "UVR-DeNoise.pth", expectedSizeMB: 121, category: "Enhancement", subcategory: "De-noise", backend: "audio-separator", stems: ["Clean", "Noise"], enabled: true },
  { id: "enh_quality", name: "Mel-RoFormer Bleed Suppressor V1", filename: "mel_band_roformer_bleed_suppressor_v1.ckpt", expectedSizeMB: 871, category: "Enhancement", subcategory: "Enhance quality", backend: "audio-separator", stems: ["Clean", "Bleed"], enabled: true },
  { id: "enh_aspiration", name: "Mel-RoFormer Aspiration (Sucial)", filename: "aspiration_mel_band_roformer_sdr_18.9845.ckpt", expectedSizeMB: 797, category: "Enhancement", subcategory: "Enhance quality", backend: "audio-separator", stems: ["Vocals", "Aspiration"], enabled: true },

  // --- OTHER ---
  { id: "other_male_female_sucial", name: "BS-RoFormer Chorus Male-Female (Sucial)", filename: "model_chorus_bs_roformer_ep_267_sdr_24.1275.ckpt", expectedSizeMB: 503, category: "Other", subcategory: "", backend: "audio-separator", stems: ["Male", "Female"], enabled: true },
  { id: "other_male_female_aufr33", name: "BS-RoFormer Male-Female (aufr33)", filename: "bs_roformer_male_female_by_aufr33_sdr_7.2889.ckpt", expectedSizeMB: 503, category: "Other", subcategory: "", backend: "audio-separator", stems: ["Male", "Female"], enabled: true },
]

function getModels() {
  return MODEL_REGISTRY.filter(m => m.enabled)
}

function getModelById(id) {
  return MODEL_REGISTRY.find(m => m.id === id)
}

module.exports = {
  MODEL_REGISTRY,
  getModels,
  getModelById
}
