import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

export interface LiveSessionOptions {
  apiKey: string;
  systemInstruction: string;
  onMessage?: (message: LiveServerMessage) => void;
  onClose?: () => void;
  onError?: (error: any) => void;
}

export class LiveSession {
  private ai: GoogleGenAI;
  private session: any;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private audioQueue: Float32Array[] = [];
  private isPlaying = false;
  private nextStartTime = 0;

  constructor(private options: LiveSessionOptions) {
    this.ai = new GoogleGenAI({ apiKey: options.apiKey });
  }

  async connect() {
    this.session = await this.ai.live.connect({
      model: "gemini-3.1-flash-live-preview",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
        },
        systemInstruction: this.options.systemInstruction,
      },
      callbacks: {
        onopen: () => {
          this.startAudioCapture();
        },
        onmessage: (message: LiveServerMessage) => {
          if (this.options.onMessage) {
            this.options.onMessage(message);
          }
          this.handleServerMessage(message);
        },
        onclose: () => {
          this.stop();
          if (this.options.onClose) this.options.onClose();
        },
        onerror: (error) => {
          console.error("Live API Error:", error);
          if (this.options.onError) this.options.onError(error);
        },
      },
    });
  }

  private async startAudioCapture() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = new AudioContext({ sampleRate: 16000 });
      this.source = this.audioContext.createMediaStreamSource(this.stream);
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

      this.processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmData = this.floatTo16BitPCM(inputData);
        const base64Data = this.arrayBufferToBase64(pcmData);

        this.session.sendRealtimeInput({
          audio: { data: base64Data, mimeType: "audio/pcm;rate=16000" },
        });
      };

      this.source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
    } catch (err) {
      console.error("Error capturing audio:", err);
    }
  }

  private handleServerMessage(message: LiveServerMessage) {
    if (message.serverContent?.modelTurn?.parts) {
      for (const part of message.serverContent.modelTurn.parts) {
        if (part.inlineData?.data) {
          const pcmData = this.base64ToArrayBuffer(part.inlineData.data);
          const floatData = this.pcmToFloat32(pcmData);
          this.queueAudio(floatData);
        }
      }
    }

    if (message.serverContent?.interrupted) {
      this.clearAudioQueue();
    }
  }

  private queueAudio(data: Float32Array) {
    this.audioQueue.push(data);
    if (!this.isPlaying) {
      this.playNext();
    }
  }

  private playNext() {
    if (this.audioQueue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const data = this.audioQueue.shift()!;
    
    if (!this.audioContext) return;

    const buffer = this.audioContext.createBuffer(1, data.length, 24000);
    buffer.getChannelData(0).set(data);

    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioContext.destination);

    const startTime = Math.max(this.audioContext.currentTime, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + buffer.duration;

    source.onended = () => {
      this.playNext();
    };
  }

  private clearAudioQueue() {
    this.audioQueue = [];
    this.isPlaying = false;
    this.nextStartTime = 0;
  }

  private floatTo16BitPCM(input: Float32Array): ArrayBuffer {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buffer;
  }

  private pcmToFloat32(input: ArrayBuffer): Float32Array {
    const view = new DataView(input);
    const output = new Float32Array(input.byteLength / 2);
    for (let i = 0; i < output.length; i++) {
      output[i] = view.getInt16(i * 2, true) / 0x8000;
    }
    return output;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return buffer;
  }

  stop() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.clearAudioQueue();
  }
}
