// Renders a score (JSON) with sampled instruments to a WAV file, faster than real time.
//   swiftc -O orchestra.swift -o <bin> && <bin> score.json out.wav
// score: { "seconds": n, "reverb": 0..100, "tracks": [ { "exs": path | "dls": program, "drums": bool, "gain": dB, "pan": -1..1,
//          "send": 0..1, "notes": [[start, duration, midi, velocity], ...], "cc": [[time, controller, value], ...] } ] }
import AVFoundation

struct Track: Decodable { var exs: String?; var dls: Int?; var drums: Bool?; var gain: Float?; var pan: Float?; var send: Float?; var notes: [[Double]]; var cc: [[Double]]? }
struct Score: Decodable { var seconds: Double; var reverb: Float?; var tracks: [Track] }
func die(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }

let score = try JSONDecoder().decode(Score.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let fmt = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
let engine = AVAudioEngine(), block: AVAudioFrameCount = 256
try engine.enableManualRenderingMode(.offline, format: fmt, maximumFrameCount: block)
let dry = AVAudioMixerNode(), wet = AVAudioMixerNode(), hall = AVAudioUnitReverb()
for n in [dry, wet, hall] as [AVAudioNode] { engine.attach(n) }
hall.loadFactoryPreset(.largeHall2); hall.wetDryMix = 100
engine.connect(dry, to: engine.mainMixerNode, format: fmt)
engine.connect(wet, to: hall, format: fmt); engine.connect(hall, to: engine.mainMixerNode, format: fmt)
hall.auAudioUnit.shouldBypassEffect = false
wet.outputVolume = (score.reverb ?? 35) / 100

let bank = URL(fileURLWithPath: "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls")
var events: [(t: Double, on: Int, s: AVAudioUnitSampler, a: UInt8, b: UInt8)] = []
for tr in score.tracks {
  let s = AVAudioUnitSampler(), m = AVAudioMixerNode(); engine.attach(s); engine.attach(m)
  engine.connect(s, to: m, format: fmt)
  engine.connect(m, to: [AVAudioConnectionPoint(node: dry, bus: dry.nextAvailableInputBus), AVAudioConnectionPoint(node: wet, bus: wet.nextAvailableInputBus)], fromBus: 0, format: fmt)
  do {
    if let e = tr.exs { try s.loadInstrument(at: URL(fileURLWithPath: e)) }
    else { try s.loadSoundBankInstrument(at: bank, program: UInt8(tr.dls ?? 48), bankMSB: tr.drums == true ? 0x78 : 0x79, bankLSB: 0) }
  } catch { die("cannot load \(tr.exs ?? "program \(tr.dls ?? -1)"): \(error)") }
  s.overallGain = 0; m.outputVolume = pow(10, (tr.gain ?? 0) / 20); m.pan = tr.pan ?? 0
  if let d = m.destination(forMixer: wet, bus: 0) { d.volume = tr.send ?? 1 }
  for c in m.engine!.outputConnectionPoints(for: m, outputBus: 0) where c.node === wet { m.destination(forMixer: wet, bus: c.bus)?.volume = tr.send ?? 1 }
  for n in tr.notes where n.count >= 4 { events.append((n[0], 1, s, UInt8(max(0, min(127, n[2]))), UInt8(max(1, min(127, n[3]))))); events.append((n[0] + n[1], 0, s, UInt8(max(0, min(127, n[2]))), 0)) }
  for c in tr.cc ?? [] { events.append((c[0], 2, s, UInt8(c[1]), UInt8(max(0, min(127, c[2]))))) }
}
events.sort { ($0.t, $0.on == 0 ? 0 : 1) < ($1.t, $1.on == 0 ? 0 : 1) }
engine.mainMixerNode.outputVolume = 0.2      // headroom: loudness is set afterwards
engine.prepare(); try engine.start()
let out = try AVAudioFile(forWriting: URL(fileURLWithPath: CommandLine.arguments[2]), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 24, AVLinearPCMIsFloatKey: false])
let buf = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: block)!
let total = AVAudioFramePosition(score.seconds * 44100); var i = 0
while engine.manualRenderingSampleTime < total {
  let t = Double(engine.manualRenderingSampleTime + Int64(block) / 2) / 44100
  while i < events.count && events[i].t <= t { let e = events[i]; if e.on == 1 { e.s.startNote(e.a, withVelocity: e.b, onChannel: 0) } else if e.on == 0 { e.s.stopNote(e.a, onChannel: 0) } else { e.s.sendController(e.a, withValue: e.b, onChannel: 0) }; i += 1 }
  let st = try engine.renderOffline(block, to: buf); if st != .success { die("render status \(st.rawValue)") }
  try out.write(from: buf)
}
