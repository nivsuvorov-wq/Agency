/* KEY OS V46.8 — optional cloud ASR client. Requires a same-origin authenticated session. */
(function registerKEYVoiceCloud(root) {
  if (!root) return;
  const config = () => root.KEYVoiceCloudConfig || {};
  const supportedMime = () => {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
      .find(type => MediaRecorder.isTypeSupported(type)) || '';
  };

  async function getHeaders() {
    const cfg = config();
    const extra = typeof cfg.getAuthHeaders === 'function' ? await cfg.getAuthHeaders() : {};
    return { ...(extra || {}) };
  }

  function stopTracks(value) {
    if (!value) return;
    try { value.getTracks().forEach(track => { try { track.stop(); } catch (_) {} }); } catch (_) {}
  }

  function createRecorder({ onStateChange, onTranscript, onError, onComplete, language = 'ru-RU' } = {}) {
    let stream = null;
    let recorder = null;
    let chunks = [];
    let active = false;
    let status = 'idle';
    let startPromise = null;
    let startCancelled = false;
    const cfg = config();
    const endpoint = typeof cfg.endpoint === 'string' && cfg.endpoint ? cfg.endpoint : '/api/voice/transcribe';
    const emit = (nextStatus, error = null) => {
      status = nextStatus === 'ready' ? 'idle' : nextStatus;
      onStateChange?.({ status: nextStatus, error, supported: true, language, provider: 'cloud' });
    };
    const cleanup = () => {
      stopTracks(stream);
      stream = null;
      recorder = null;
      chunks = [];
      active = false;
    };
    const complete = () => { try { onComplete?.(); } catch (_) {} };

    function start() {
      if (active) return Promise.resolve(true);
      if (startPromise) return startPromise;
      if (!cfg.enabled) return Promise.reject(new Error('cloud_voice_not_enabled'));
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return Promise.reject(new Error('cloud_voice_not_supported'));
      const mimeType = supportedMime();
      if (!mimeType) return Promise.reject(new Error('cloud_voice_format_not_supported'));

      startCancelled = false;
      status = 'starting';
      emit('starting');
      const pending = Promise.resolve().then(async () => {
        let acquiredStream = null;
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          if (startCancelled) {
            stopTracks(acquiredStream);
            status = 'idle';
            complete();
            return false;
          }
          stream = acquiredStream;
          chunks = [];
          recorder = new MediaRecorder(stream, { mimeType });
          recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
          recorder.onerror = () => {
            emit('error', 'microphone_recording_failed');
            cleanup();
            onError?.('microphone_recording_failed');
            complete();
          };
          recorder.onstop = async () => {
            const recordedType = recorder?.mimeType || mimeType;
            const blob = new Blob(chunks, { type: recordedType });
            chunks = [];
            // Recording has stopped: release the microphone before network transcription begins.
            stopTracks(stream);
            stream = null;
            active = false;
            try {
              emit('processing');
              if (!blob.size) throw new Error('empty_audio');
              const headers = await getHeaders();
              const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type || mimeType, ...headers }, body: blob, cache: 'no-store' });
              const result = await response.json().catch(() => ({}));
              if (!response.ok) throw new Error(result.error || `transcription_http_${response.status}`);
              const text = String(result.text || '').trim();
              if (!text) throw new Error('empty_transcription');
              onTranscript?.(text, { final: true, source: 'cloud_voice', transcript: text, provider: result.provider || 'openai', model: result.model || null });
              emit('ready');
            } catch (error) {
              const message = String(error?.message || error || 'cloud_transcription_failed');
              emit('error', message);
              onError?.(message);
            } finally {
              cleanup();
              complete();
            }
          };
          recorder.start(250);
          active = true;
          emit('listening');
          return true;
        } catch (error) {
          if (acquiredStream && acquiredStream !== stream) stopTracks(acquiredStream);
          cleanup();
          const message = String(error?.message || error || 'microphone_recording_failed');
          emit('error', message);
          onError?.(message);
          complete();
          throw error;
        } finally {
          if (startPromise === pending) startPromise = null;
        }
      });
      startPromise = pending;
      return pending;
    }

    function stop() {
      if (status === 'starting' && startPromise) {
        startCancelled = true;
        status = 'idle';
        emit('ready');
        return;
      }
      if (status === 'processing') return;
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); }
        catch (error) {
          cleanup();
          const message = String(error?.message || error || 'microphone_stop_failed');
          emit('error', message);
          onError?.(message);
          complete();
        }
      } else {
        cleanup();
        emit('ready');
        complete();
      }
    }

    return { start, stop, getState: () => ({ status, supported: true, provider: 'cloud' }) };
  }

  root.KEYVoiceCloud = { createRecorder, isEnabled: () => Boolean(config().enabled) };
})(typeof window !== 'undefined' ? window : null);
