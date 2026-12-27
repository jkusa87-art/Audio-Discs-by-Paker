// Audio i Płyty by Paker – moduł płyt dla Windows (IMAPI2 + odczyt CD audio).
// GPL-3.0, (C) 2026 PakerSoft (pakersoft.com)
// Kompilacja (Windows, .NET Framework 4.x, wbudowany w system):
//   csc /nologo /optimize+ /platform:x64 /target:exe /r:Microsoft.CSharp.dll /out:pakerdisc.exe pakerdisc.cs
// Program wypisuje na stdout po jednej linii JSON na zdarzenie:
//   {"t":"progress","p":0.42,"a":"writing",...}  {"t":"result",...}  {"t":"error","code":"...","msg":"..."}
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

static class PakerDisc
{
    const string CLIENT = "Audio i Plyty by Paker";
    static readonly object outLock = new object();

    // ───────────────────────── wyjście JSON ─────────────────────────
    static string Q(string s)
    {
        if (s == null) return "null";
        var b = new StringBuilder("\"");
        foreach (char c in s)
        {
            switch (c)
            {
                case '"': b.Append("\\\""); break;
                case '\\': b.Append("\\\\"); break;
                case '\n': b.Append("\\n"); break;
                case '\r': b.Append("\\r"); break;
                case '\t': b.Append("\\t"); break;
                default:
                    if (c < 0x20) b.Append("\\u").Append(((int)c).ToString("x4"));
                    else b.Append(c);
                    break;
            }
        }
        return b.Append('"').ToString();
    }
    static string N(double v) { return double.IsNaN(v) || double.IsInfinity(v) ? "0" : v.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture); }
    static void Emit(string json) { lock (outLock) { Console.Out.WriteLine(json); Console.Out.Flush(); } }
    static void Progress(double p, string action, string extra)
    {
        if (p < 0) p = 0; if (p > 1) p = 1;
        Emit("{\"t\":\"progress\",\"p\":" + N(p) + ",\"a\":" + Q(action) + (string.IsNullOrEmpty(extra) ? "" : "," + extra) + "}");
    }
    static void Fail(string code, string msg) { Emit("{\"t\":\"error\",\"code\":" + Q(code) + ",\"msg\":" + Q(msg) + "}"); }

    // ───────────────────────── argumenty ─────────────────────────
    static Dictionary<string, string> A = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    static string Arg(string k, string d) { string v; return A.TryGetValue(k, out v) ? v : d; }
    static int ArgI(string k, int d) { int v; return int.TryParse(Arg(k, ""), out v) ? v : d; }
    static bool ArgB(string k) { var v = Arg(k, "0"); return v == "1" || v.Equals("true", StringComparison.OrdinalIgnoreCase); }
    static List<string> ArgList(string k)
    {
        var f = Arg(k, "");
        var l = new List<string>();
        if (f.Length == 0 || !File.Exists(f)) return l;
        foreach (var line in File.ReadAllLines(f, Encoding.UTF8)) { var s = line.Trim(); if (s.Length > 0) l.Add(s); }
        return l;
    }

    [MTAThread]
    static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        for (int i = 1; i + 1 < args.Length; i++) if (args[i] == "--log") { var w = new StreamWriter(new FileStream(args[i + 1], FileMode.Create, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete), new UTF8Encoding(false)); w.AutoFlush = true; Console.SetOut(w); }
        if (args.Length == 0) { Fail("usage", "pakerdisc <command> [--key value]..."); return 2; }
        for (int i = 1; i < args.Length; i++)
        {
            if (args[i].StartsWith("--"))
            {
                string k = args[i].Substring(2), v = "1";
                if (i + 1 < args.Length && !args[i + 1].StartsWith("--")) v = args[++i];
                A[k] = v;
            }
        }
        try
        {
            switch (args[0])
            {
                case "drives": Drives(); break;
                case "info": Info(); break;
                case "toc": Toc(); break;
                case "burn-data": BurnData(); break;
                case "burn-iso": BurnIso(); break;
                case "burn-audio": BurnAudio(); break;
                case "erase": Erase(); break;
                case "iso-from-files": IsoFromFiles(); break;
                case "iso-from-disc": IsoFromDisc(); break;
                case "rip": Rip(); break;
                case "scan": Scan(); break;
                case "usb-write": UsbWrite(); break;
                case "usb-safety-test": UsbSafetyTest(); break;
                case "usb-storage-test": UsbSyntheticStorageTest(); break;
                case "eject": Tray(true); break;
                case "close": Tray(false); break;
                default: Fail("usage", "unknown command " + args[0]); return 2;
            }
            return 0;
        }
        catch (CodeEx e) { Fail(e.Code, e.Code); return 1; }
        catch (COMException e) { Fail(ComCode(e.ErrorCode), e.Message); return 1; }
        catch (Exception e)
        {
            var ce = e.InnerException as COMException;
            if (ce != null) { Fail(ComCode(ce.ErrorCode), ce.Message); return 1; }
            var cx = e.InnerException as CodeEx;
            if (cx != null) { Fail(cx.Code, cx.Code); return 1; }
            Fail("error", e.Message); return 1;
        }
    }

    // Znane kody IMAPI2 na krótkie nazwy (interfejs tłumaczy je na 14 języków); reszta: com_XXXXXXXX + opis z Windows
    static string ComCode(int hr)
    {
        switch ((uint)hr)
        {
            case 0xC0AA0002: return "cancelled";
            case 0xC0AA0202: return "no_media";
            case 0xC0AA0203: return "media_incompatible";
            case 0xC0AA0204: return "media_upside_down";
            case 0xC0AA0205: return "drive_busy";
            case 0xC0AA0207: return "drive_busy";
            case 0xC0AA0209: return "media_write_protected";
            case 0x80070015: return "no_media";
            case 0x80070005: return "access_denied";
            case 0x80070020: return "drive_busy";
            default: return "com_" + ((uint)hr).ToString("X8");
        }
    }
    class CodeEx : Exception { public string Code; public CodeEx(string c) : base(c) { Code = c; } }

    // ───────────────────────── IMAPI2: napędy ─────────────────────────
    static dynamic Com(string progId)
    {
        var t = Type.GetTypeFromProgID(progId);
        if (t == null) throw new Exception("IMAPI2 not available (" + progId + ")");
        return Activator.CreateInstance(t);
    }

    static string LetterOf(dynamic rec)
    {
        try
        {
            object[] v = (object[])rec.VolumePathNames;
            if (v != null) foreach (var o in v) { var s = o as string; if (!string.IsNullOrEmpty(s)) return s.Substring(0, 1).ToUpperInvariant(); }
        }
        catch { }
        return "";
    }

    static dynamic Recorder(string letter)
    {
        letter = (letter ?? "").Trim().TrimEnd(':', '\\').ToUpperInvariant();
        dynamic master = Com("IMAPI2.MsftDiscMaster2");
        int n = master.Count;
        for (int i = 0; i < n; i++)
        {
            string id = master[i];
            dynamic rec = Com("IMAPI2.MsftDiscRecorder2");
            rec.InitializeDiscRecorder(id);
            if (letter.Length == 0 || LetterOf(rec) == letter) return rec;
        }
        throw new CodeEx("no_drive");
    }

    static string MediaName(int t)
    {
        string[] n = { "", "CD-ROM", "CD-R", "CD-RW", "DVD-ROM", "DVD-RAM", "DVD+R", "DVD+RW", "DVD+R DL", "DVD-R", "DVD-RW", "DVD-R DL", "Disk", "DVD+RW DL", "HD DVD-ROM", "HD DVD-R", "HD DVD-RAM", "BD-ROM", "BD-R", "BD-RE" };
        return t >= 0 && t < n.Length ? n[t] : "";
    }
    static int KbPerX(int mediaType)
    {
        if (mediaType >= 1 && mediaType <= 3) return 176;      // CD 1x = 75 sektorów 2352 B (≈176 KB/s)
        if (mediaType >= 17) return 4495;                      // BD 1x
        return 1385;                                           // DVD 1x
    }

    static string MediaJson(dynamic rec)
    {
        var sb = new StringBuilder();
        int type = 0; bool blank = false, writable = false; long free = 0, total = 0; string speeds = "";
        bool present = true; string status = "";
        try
        {
            dynamic fmt = Com("IMAPI2.MsftDiscFormat2Data");
            if (fmt.IsRecorderSupported(rec))
            {
                fmt.Recorder = rec;
                try { type = (int)fmt.CurrentPhysicalMediaType; } catch { present = false; }
                if (present)
                {
                    try { writable = fmt.IsCurrentMediaSupported(rec); } catch { }
                    try { blank = fmt.MediaHeuristicallyBlank; } catch { }
                    try { free = (long)(int)fmt.FreeSectorsOnMedia; } catch { }
                    try { total = (long)(int)fmt.TotalSectorsOnMedia; } catch { }
                    try
                    {
                        object[] sp = (object[])fmt.SupportedWriteSpeeds;
                        var l = new List<string>();
                        if (sp != null) foreach (var o in sp) l.Add(Convert.ToInt32(o).ToString());
                        speeds = string.Join(",", l.ToArray());
                    }
                    catch { }
                    try { status = ((int)fmt.CurrentMediaStatus).ToString(); } catch { }
                }
            }
        }
        catch { present = false; }
        sb.Append("\"media\":{\"present\":").Append(present && type != 0 ? "true" : "false")
          .Append(",\"type\":").Append(type).Append(",\"name\":").Append(Q(MediaName(type)))
          .Append(",\"blank\":").Append(blank ? "true" : "false")
          .Append(",\"writable\":").Append(writable ? "true" : "false")
          .Append(",\"freeSectors\":").Append(free).Append(",\"totalSectors\":").Append(total)
          .Append(",\"kbPerX\":").Append(KbPerX(type))
          .Append(",\"speeds\":[").Append(speeds).Append("]")
          .Append(",\"status\":").Append(Q(status)).Append("}");
        return sb.ToString();
    }

    static void Drives()
    {
        var seen = new HashSet<string>();
        var parts = new List<string>();
        try
        {
            dynamic master = Com("IMAPI2.MsftDiscMaster2");
            int n = master.Count;
            for (int i = 0; i < n; i++)
            {
                try
                {
                    string id = master[i];
                    dynamic rec = Com("IMAPI2.MsftDiscRecorder2");
                    rec.InitializeDiscRecorder(id);
                    string letter = LetterOf(rec);
                    if (letter.Length == 0) continue;
                    seen.Add(letter);
                    bool canWrite = false;
                    try { dynamic f = Com("IMAPI2.MsftDiscFormat2Data"); canWrite = f.IsRecorderSupported(rec); } catch { }
                    string vendor = "", product = "", rev = "";
                    try { vendor = ((string)rec.VendorId).Trim(); product = ((string)rec.ProductId).Trim(); rev = ((string)rec.ProductRevision).Trim(); } catch { }
                    parts.Add("{\"letter\":" + Q(letter) + ",\"vendor\":" + Q(vendor) + ",\"product\":" + Q(product) + ",\"rev\":" + Q(rev) + ",\"writer\":" + (canWrite ? "true" : "false") + "}");
                }
                catch { }
            }
        }
        catch { }
        // napędy tylko do odczytu, których IMAPI2 nie zgłasza
        foreach (var d in DriveInfo.GetDrives())
        {
            if (d.DriveType != DriveType.CDRom) continue;
            string l = d.Name.Substring(0, 1).ToUpperInvariant();
            if (seen.Contains(l)) continue;
            parts.Add("{\"letter\":" + Q(l) + ",\"vendor\":\"\",\"product\":\"\",\"rev\":\"\",\"writer\":false}");
        }
        Emit("{\"t\":\"result\",\"drives\":[" + string.Join(",", parts.ToArray()) + "]}");
    }

    static void Info()
    {
        string letter = Arg("drive", "");
        var sb = new StringBuilder("{\"t\":\"result\",\"letter\":" + Q(letter));
        try { dynamic rec = Recorder(letter); sb.Append(",").Append(MediaJson(rec)); }
        catch { sb.Append(",\"media\":{\"present\":false,\"type\":0,\"name\":\"\",\"blank\":false,\"writable\":false,\"freeSectors\":0,\"totalSectors\":0,\"kbPerX\":176,\"speeds\":[],\"status\":\"\"}"); }
        // etykieta i zajętość płyty z danymi
        try
        {
            var di = new DriveInfo(letter + ":\\");
            if (di.IsReady) sb.Append(",\"volume\":{\"label\":").Append(Q(di.VolumeLabel)).Append(",\"fs\":").Append(Q(di.DriveFormat)).Append(",\"size\":").Append(di.TotalSize).Append("}");
        }
        catch { }
        string toc = TocJson(letter, true);
        if (toc != null) sb.Append(",").Append(toc);
        sb.Append("}");
        Emit(sb.ToString());
    }

    static void Toc()
    {
        string toc = TocJson(Arg("drive", ""), true);
        Emit("{\"t\":\"result\"," + (toc ?? "\"tracks\":[]") + "}");
    }

    static void ApplySpeed(dynamic fmt)
    {
        int sp = ArgI("speed", 0); // sektorów na sekundę, 0 = maksymalna
        try { fmt.SetWriteSpeed(sp > 0 ? sp : -1, false); } catch { }
    }

    // ───────────────────────── IMAPI2: zdarzenia postępu ─────────────────────────
    static readonly Guid DDiscFormat2DataEvents = new Guid("2735413C-7F64-5B0F-8F00-5D77AFBE261E");
    static readonly Guid DDiscFormat2TrackAtOnceEvents = new Guid("2735413F-7F64-5B0F-8F00-5D77AFBE261E");
    static readonly Guid DDiscFormat2EraseEvents = new Guid("2735413A-7F64-5B0F-8F00-5D77AFBE261E");
    static readonly Guid DFileSystemImageEvents = new Guid("2C941FDF-975B-59BE-A960-9A2A262853A5");
    delegate void Upd2(object sender, object args);
    delegate void Upd3(object sender, object a, object b);
    delegate void Upd4(object sender, object a, object b, object c);

    static bool Hook(object com, Guid iid, int dispid, Delegate d)
    {
        try { ComEventsHelper.Combine(com, iid, dispid, d); return true; }
        catch { return false; }
    }

    static string[] DataActions = { "validating", "formatting", "initializing", "calibrating", "writing", "finalizing", "done", "verifying" };

    static void WriteStream(dynamic rec, IStream stream, bool closeDisc, string label, int copyIndex, int copies)
    {
        dynamic fmt = Com("IMAPI2.MsftDiscFormat2Data");
        if (!fmt.IsRecorderSupported(rec)) throw new CodeEx("not_a_writer");
        fmt.Recorder = rec;
        fmt.ClientName = CLIENT;
        if (!fmt.IsCurrentMediaSupported(rec)) throw new CodeEx("media_incompatible");
        try { fmt.ForceMediaToBeClosed = closeDisc; } catch { }
        ApplySpeed(fmt);
        string ex = "\"copy\":" + copyIndex + ",\"copies\":" + copies;
        Upd2 upd = delegate (object s, object a)
        {
            try
            {
                dynamic e = a;
                int act = (int)e.CurrentAction;
                string an = act >= 0 && act < DataActions.Length ? DataActions[act] : "writing";
                double p = 0; int remain = 0;
                try { long st = (long)(int)e.StartLba, cnt = (long)(int)e.SectorCount, last = (long)(int)e.LastWrittenLba; if (cnt > 0) p = (double)(last - st) / cnt; } catch { }
                try { remain = (int)e.RemainingTime; } catch { }
                if (act == 6) p = 1;
                Progress(p, an, ex + ",\"remain\":" + remain);
            }
            catch { }
        };
        bool hooked = Hook((object)fmt, DDiscFormat2DataEvents, 0x200, upd);
        Progress(0, "initializing", ex + (hooked ? "" : ",\"indeterminate\":true"));
        fmt.Write(stream);
        Progress(1, "done", ex);
    }

    // ───────────────────────── strumienie plików (IStream) ─────────────────────────
    [DllImport("shlwapi.dll", CharSet = CharSet.Unicode, ExactSpelling = true, PreserveSig = false)]
    static extern void SHCreateStreamOnFileEx(string pszFile, uint grfMode, uint dwAttributes, bool fCreate, IStream pstmTemplate, out IStream ppstm);
    const uint STGM_READ = 0x0, STGM_SHARE_DENY_WRITE = 0x20, STGM_SHARE_DENY_NONE = 0x40;
    static IStream OpenStream(string path)
    {
        IStream s;
        SHCreateStreamOnFileEx(path, STGM_READ | STGM_SHARE_DENY_NONE, 0, false, null, out s);
        return s;
    }
    static long StreamSize(IStream s) { System.Runtime.InteropServices.ComTypes.STATSTG st; s.Stat(out st, 1); return st.cbSize; }

    // ───────────────────────── system plików (IMAPI2FS) ─────────────────────────
    static dynamic BuildImage(List<string> sources, string label, dynamic recOrNull, bool unlimited)
    {
        dynamic fsi = Com("IMAPI2FS.MsftFileSystemImage");
        long biggest = 0;
        foreach (var p in sources) { int t = p.IndexOf('\t'); biggest = Math.Max(biggest, Biggest(t > 0 ? p.Substring(0, t) : p)); }
        // pliki ≥ 4 GB mieszczą się tylko w UDF
        bool udfOnly = biggest >= 0xFFFFFFFFL;
        if (recOrNull != null) { try { fsi.ChooseImageDefaults(recOrNull); } catch { } }
        fsi.FileSystemsToCreate = udfOnly ? 4 : 7; // 1 ISO9660, 2 Joliet, 4 UDF
        if (unlimited) { try { fsi.FreeMediaBlocks = 0; } catch { } }
        if (!string.IsNullOrEmpty(label)) { try { fsi.VolumeName = label; } catch { try { fsi.VolumeName = label.Length > 16 ? label.Substring(0, 16) : label; } catch { } } }
        Upd4 upd = delegate (object s, object file, object copied, object total)
        {
            try
            {
                double c = Convert.ToDouble(copied), t = Convert.ToDouble(total);
                Progress(t > 0 ? c / t : 0, "adding", "\"file\":" + Q(Convert.ToString(file)));
            }
            catch { }
        };
        Hook((object)fsi, DFileSystemImageEvents, 0x100, upd);
        dynamic root = fsi.Root;
        int i = 0;
        foreach (var p0 in sources)
        {
            i++;
            string p = p0;
            int tab = p0.IndexOf('\t');
            if (tab > 0)
            {
                p = p0.Substring(0, tab);
                string rel = p0.Substring(tab + 1).Replace('/', '\\').Trim('\\');
                string[] parts = rel.Split('\\');
                string cur = "";
                for (int k = 0; k < parts.Length - 1; k++)
                {
                    cur = cur.Length == 0 ? parts[k] : cur + "\\" + parts[k];
                    try { root.AddDirectory(cur); } catch { }
                }
                root.AddFile(rel, OpenStream(p));
                if ((i & 15) == 0) Progress((double)i / sources.Count, "adding", "\"file\":" + Q(p));
                continue;
            }
            if (Directory.Exists(p)) root.AddTree(p, true);
            else if (File.Exists(p))
            {
                string name = Path.GetFileName(p);
                root.AddFile(name, OpenStream(p));
            }
            Progress((double)i / sources.Count, "adding", "\"file\":" + Q(p));
        }
        return fsi;
    }
    static long Biggest(string p)
    {
        try
        {
            if (File.Exists(p)) return new FileInfo(p).Length;
            long m = 0;
            if (Directory.Exists(p)) foreach (var f in Directory.EnumerateFiles(p, "*", SearchOption.AllDirectories)) { try { m = Math.Max(m, new FileInfo(f).Length); } catch { } }
            return m;
        }
        catch { return 0; }
    }

    static void BurnData()
    {
        var src = ArgList("list");
        if (src.Count == 0) throw new CodeEx("empty");
        dynamic rec = Recorder(Arg("drive", ""));
        string label = Arg("label", "");
        bool close = ArgB("close");
        rec.AcquireExclusiveAccess(true, CLIENT);
        try
        {
            dynamic fsi = BuildImage(src, label, rec, false);
            // dopisywanie do istniejącej sesji (multisesja), gdy płyta nie jest pusta i nie jest zamknięta
            try
            {
                dynamic fmt0 = Com("IMAPI2.MsftDiscFormat2Data");
                fmt0.Recorder = rec;
                if (!fmt0.MediaHeuristicallyBlank && ArgB("append"))
                {
                    fsi.MultisessionInterfaces = fmt0.MultisessionInterfaces;
                    fsi.ImportFileSystem();
                }
            }
            catch { }
            dynamic res = fsi.CreateResultImage();
            IStream st = (IStream)res.ImageStream;
            Progress(0, "initializing", null);
            WriteStream(rec, st, close, label, 1, 1);
        }
        finally { try { rec.ReleaseExclusiveAccess(); } catch { } }
        if (ArgB("eject")) { try { rec.EjectMedia(); } catch { } }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }

    static void BurnIso()
    {
        string iso = Arg("iso", "");
        if (!File.Exists(iso)) throw new FileNotFoundException(iso);
        int copies = Math.Max(1, ArgI("copies", 1));
        bool verify = ArgB("verify");
        string letter = Arg("drive", "");
        string isoHash = null;
        for (int c = 1; c <= copies; c++)
        {
            if (c > 1)
            {
                Emit("{\"t\":\"need-disc\",\"copy\":" + c + ",\"copies\":" + copies + "}");
                // czekamy, aż użytkownik włoży kolejną pustą płytę (interfejs wysyła linię na stdin)
                var line = Console.In.ReadLine();
                if (line == null || line.Trim() == "cancel") throw new CodeEx("cancelled");
            }
            dynamic rec = Recorder(letter);
            rec.AcquireExclusiveAccess(true, CLIENT);
            try { WriteStream(rec, OpenStream(iso), true, "", c, copies); }
            finally { try { rec.ReleaseExclusiveAccess(); } catch { } }
            if (verify)
            {
                if (isoHash == null) isoHash = HashFile(iso, "hash-iso");
                string discHash = HashDisc(letter, new FileInfo(iso).Length);
                bool ok = discHash == isoHash;
                Emit("{\"t\":\"verify\",\"copy\":" + c + ",\"ok\":" + (ok ? "true" : "false") + "}");
                if (!ok) throw new CodeEx("verify_failed");
            }
            try { rec.EjectMedia(); } catch { }
        }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }

    static string HashFile(string path, string action)
    {
        using (var sha = SHA256.Create())
        using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20))
        {
            long len = fs.Length, done = 0; var buf = new byte[1 << 20]; int r;
            while ((r = fs.Read(buf, 0, buf.Length)) > 0) { sha.TransformBlock(buf, 0, r, null, 0); done += r; if ((done & ((8 << 20) - 1)) < r) Progress((double)done / len, action, null); }
            sha.TransformFinalBlock(buf, 0, 0);
            return BitConverter.ToString(sha.Hash);
        }
    }

    // ───────────────────────── Audio CD (Track-At-Once) ─────────────────────────
    static string[] TaoActions = { "initializing", "initializing", "writing", "finalizing", "verifying" };
    static void BurnAudio()
    {
        if (ArgB("gapless"))
        {
            // Najpierw sprawdzamy, czy napęd umie zapis „raw” (DAO). Gdy nie umie – zwykły tryb z przerwami.
            try { if (BurnAudioRaw()) return; }
            catch (CodeEx e) { if (e.Code != "raw_unsupported") throw; }
            Emit("{\"t\":\"warn\",\"code\":\"gapless_unsupported\"}");
        }
        BurnAudioTao();
    }
    static readonly Guid DDiscFormat2RawCDEvents = new Guid("27354142-7F64-5B0F-8F00-5D77AFBE261E");
    static string[] RawActions = { "initializing", "initializing", "writing", "finalizing" };
    static bool BurnAudioRaw()
    {
        var tracks = ArgList("list");
        if (tracks.Count == 0) throw new CodeEx("empty");
        dynamic rec = Recorder(Arg("drive", ""));
        dynamic fmt;
        try { fmt = Com("IMAPI2.MsftDiscFormat2RawCD"); } catch { throw new CodeEx("raw_unsupported"); }
        bool ok = false; try { ok = fmt.IsRecorderSupported(rec); } catch { }
        if (!ok) throw new CodeEx("raw_unsupported");
        fmt.Recorder = rec;
        fmt.ClientName = CLIENT;
        try { if (!fmt.IsCurrentMediaSupported(rec)) throw new CodeEx("media_incompatible"); } catch (CodeEx) { throw; } catch { throw new CodeEx("raw_unsupported"); }
        // typy sektorów: 1 = tylko PQ, 2 = R-W „cooked”, 3 = R-W raw – bierzemy pierwszy obsługiwany, zaczynając od PQ
        int type = 0;
        try
        {
            object[] st = (object[])fmt.SupportedSectorTypes;
            var have = new List<int>(); foreach (var o in st) have.Add(Convert.ToInt32(o));
            foreach (int want in new[] { 1, 3, 2 }) if (have.Contains(want)) { type = want; break; }
        }
        catch { }
        if (type == 0) throw new CodeEx("raw_unsupported");
        dynamic img;
        try { img = Com("IMAPI2.MsftRawCDImageCreator"); } catch { throw new CodeEx("raw_unsupported"); }
        img.ResultingImageType = type;
        try { img.DisableGaplessAudio = false; } catch { }
        Progress(0, "preparing", null);
        for (int i = 0; i < tracks.Count; i++) img.AddTrack(0 /* IMAPI_CD_SECTOR_AUDIO */, OpenStream(tracks[i]));
        IStream stream = (IStream)img.CreateResultImage();
        fmt.RequestedSectorType = type;
        ApplySpeed(fmt);
        Upd2 upd = delegate (object s, object a)
        {
            try
            {
                dynamic e = a; int act = (int)e.CurrentAction; double p = 0;
                try { long st0 = (long)(int)e.StartLba, cnt = (long)(int)e.SectorCount, last = (long)(int)e.LastWrittenLba; if (cnt > 0) p = (double)(last - st0) / cnt; } catch { }
                Progress(p, act >= 0 && act < RawActions.Length ? RawActions[act] : "writing", null);
            }
            catch { }
        };
        Hook((object)fmt, DDiscFormat2RawCDEvents, 0x200, upd);
        rec.AcquireExclusiveAccess(true, CLIENT);
        try
        {
            fmt.PrepareMedia();
            try { fmt.WriteMedia(stream); }
            finally { try { fmt.ReleaseMedia(); } catch { } }
        }
        finally { try { rec.ReleaseExclusiveAccess(); } catch { } }
        try { rec.EjectMedia(); } catch { }
        Emit("{\"t\":\"result\",\"ok\":true,\"gapless\":true}");
        return true;
    }
    static void BurnAudioTao()
    {
        var tracks = ArgList("list"); // surowe PCM 44,1 kHz / 16 bit / stereo, dopełnione do 2352 B
        if (tracks.Count == 0) throw new CodeEx("empty");
        dynamic rec = Recorder(Arg("drive", ""));
        rec.AcquireExclusiveAccess(true, CLIENT);
        dynamic tao = Com("IMAPI2.MsftDiscFormat2TrackAtOnce");
        try
        {
            if (!tao.IsRecorderSupported(rec)) throw new CodeEx("not_a_writer");
            tao.Recorder = rec;
            tao.ClientName = CLIENT;
            if (!tao.IsCurrentMediaSupported(rec)) throw new CodeEx("media_incompatible");
            ApplySpeed(tao);
            long totalSectors = 0;
            foreach (var t in tracks) totalSectors += (new FileInfo(t).Length + 2351) / 2352;
            int cur = 0;
            Upd2 upd = delegate (object s, object a)
            {
                try
                {
                    dynamic e = a;
                    int act = (int)e.CurrentAction;
                    double p = 0;
                    try { long st = (long)(int)e.StartLba, cnt = (long)(int)e.SectorCount, last = (long)(int)e.LastWrittenLba; if (cnt > 0) p = (double)(last - st) / cnt; } catch { }
                    Progress((cur + p) / tracks.Count, act >= 0 && act < TaoActions.Length ? TaoActions[act] : "writing", "\"track\":" + (cur + 1) + ",\"tracks\":" + tracks.Count);
                }
                catch { }
            };
            Hook((object)tao, DDiscFormat2TrackAtOnceEvents, 0x200, upd);
            tao.PrepareMedia();
            try
            {
                int free = 0; try { free = (int)tao.FreeSectorsOnMedia; } catch { }
                if (free > 0 && totalSectors > free) throw new CodeEx("not_enough_space");
                for (cur = 0; cur < tracks.Count; cur++)
                {
                    Progress((double)cur / tracks.Count, "writing", "\"track\":" + (cur + 1) + ",\"tracks\":" + tracks.Count);
                    tao.AddAudioTrack(OpenStream(tracks[cur]));
                }
                Progress(1, "finalizing", null);
            }
            finally { try { tao.ReleaseMedia(); } catch { } }
        }
        finally { try { rec.ReleaseExclusiveAccess(); } catch { } }
        try { rec.EjectMedia(); } catch { }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }

    // ───────────────────────── czyszczenie RW ─────────────────────────
    static void Erase()
    {
        dynamic rec = Recorder(Arg("drive", ""));
        rec.AcquireExclusiveAccess(true, CLIENT);
        try
        {
            dynamic er = Com("IMAPI2.MsftDiscFormat2Erase");
            er.Recorder = rec;
            er.ClientName = CLIENT;
            er.FullErase = ArgB("full");
            Upd3 upd = delegate (object s, object elapsed, object total)
            {
                try { double e = Convert.ToDouble(elapsed), t = Convert.ToDouble(total); Progress(t > 0 ? e / t : 0, "erasing", "\"remain\":" + (int)Math.Max(0, t - e)); } catch { }
            };
            bool hooked = Hook((object)er, DDiscFormat2EraseEvents, 0x200, upd);
            Progress(0, "erasing", hooked ? null : "\"indeterminate\":true");
            er.EraseMedia();
        }
        finally { try { rec.ReleaseExclusiveAccess(); } catch { } }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }

    // ───────────────────────── obrazy ISO ─────────────────────────
    static void IsoFromFiles()
    {
        var src = ArgList("list");
        string outp = Arg("out", "");
        if (src.Count == 0 || outp.Length == 0) throw new CodeEx("empty");
        dynamic fsi = BuildImage(src, Arg("label", ""), null, true);
        dynamic res = fsi.CreateResultImage();
        IStream st = (IStream)res.ImageStream;
        long size = StreamSize(st);
        string tmp = outp + ".part";
        var buf = new byte[1 << 20];
        IntPtr pRead = Marshal.AllocHGlobal(4);
        try
        {
            using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
            {
                long done = 0;
                while (true)
                {
                    st.Read(buf, buf.Length, pRead);
                    int r = Marshal.ReadInt32(pRead);
                    if (r <= 0) break;
                    fs.Write(buf, 0, r); done += r;
                    if ((done & ((16 << 20) - 1)) < r) Progress(size > 0 ? (double)done / size : 0, "writing", "\"bytes\":" + done + ",\"size\":" + size);
                }
            }
        }
        finally { Marshal.FreeHGlobal(pRead); }
        if (File.Exists(outp)) File.Delete(outp);
        File.Move(tmp, outp);
        Emit("{\"t\":\"result\",\"ok\":true,\"out\":" + Q(outp) + ",\"size\":" + new FileInfo(outp).Length + "}");
    }

    // ───────────────────────── pendrive startowy z obrazu ISO ─────────────────────────
    // Uruchamiane z uprawnieniami administratora. Kasuje cały wskazany dysk USB, więc przed
    // czymkolwiek sprawdza jeszcze raz, że to ten sam dysk, który wybrał użytkownik, i że nie jest systemowy.
    static string RunPs(string script, bool check)
    {
        var psi = new System.Diagnostics.ProcessStartInfo("powershell.exe", "-NoProfile -NonInteractive -EncodedCommand " + Convert.ToBase64String(Encoding.Unicode.GetBytes("$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + script)));
        psi.UseShellExecute = false; psi.CreateNoWindow = true; psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
        psi.StandardOutputEncoding = Encoding.UTF8;
        using (var p = System.Diagnostics.Process.Start(psi))
        {
            string err = null;
            var t = new System.Threading.Thread(() => { err = p.StandardError.ReadToEnd(); });
            t.Start();
            string o = p.StandardOutput.ReadToEnd();
            p.WaitForExit(); t.Join();
            if (check && p.ExitCode != 0) throw new Exception(((err ?? "") + " " + o).Trim());
            return o.Trim();
        }
    }
    static int RunExe(string exe, string args, Action<string> onLine)
    {
        var psi = new System.Diagnostics.ProcessStartInfo(exe, args);
        psi.UseShellExecute = false; psi.CreateNoWindow = true; psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
        using (var p = System.Diagnostics.Process.Start(psi))
        {
            var sb = new StringBuilder();
            int c;
            while ((c = p.StandardOutput.Read()) >= 0)
            {
                if (c == '\r' || c == '\n') { if (sb.Length > 0 && onLine != null) onLine(sb.ToString()); sb.Length = 0; }
                else sb.Append((char)c);
            }
            p.StandardError.ReadToEnd();
            p.WaitForExit();
            return p.ExitCode;
        }
    }
    static string PsQ(string v) { return "'" + (v ?? "").Replace("'", "''") + "'"; }
    static void CheckCancel() { string c = Arg("cancel", ""); if (c != "" && File.Exists(c)) throw new CodeEx("cancelled"); }

    const uint GENERIC_WRITE = 0x40000000, FILE_FLAG_NO_BUFFERING = 0x20000000, FILE_FLAG_WRITE_THROUGH = 0x80000000;
    const uint IOCTL_DISK_UPDATE_PROPERTIES = 0x00070140;

    // Pure identity comparison for synthetic tests. Failure to read any identity field is not consent.
    static void CheckUsbIdentity(string info, long expSize, string expSerial, string expName)
    {
        if (expSize <= 0 || String.IsNullOrWhiteSpace(expSerial) || String.IsNullOrWhiteSpace(expName)) throw new CodeEx("usb_changed");
        var f = (info ?? "").Split('|');
        if (f.Length != 6) throw new CodeEx("usb_changed");
        if (!(f[0] == "USB" || f[0] == "SD" || f[0] == "MMC")) throw new CodeEx("usb_not_removable");
        bool system, boot;
        if (!Boolean.TryParse(f[1], out system) || !Boolean.TryParse(f[2], out boot)) throw new CodeEx("usb_changed");
        if (system || boot) throw new CodeEx("usb_system_disk");
        long size;
        if (!Int64.TryParse(f[3], out size) || size != expSize || f[4].Trim() != expSerial.Trim() || f[5].Trim() != expName.Trim()) throw new CodeEx("usb_changed");
    }

    static void ValidateUsb(int disk, bool checkPartitions)
    {
        long expSize;
        if (disk < 0 || !Int64.TryParse(Arg("size", "0"), out expSize)) throw new CodeEx("usb_changed");
        string info = RunPs("$ErrorActionPreference='Stop'; $d=Get-Disk -Number " + disk + " -ErrorAction Stop; if ($null -eq $d) { throw 'Disk unavailable' }; \"$($d.BusType)|$($d.IsSystem)|$($d.IsBoot)|$($d.Size)|$($d.SerialNumber)|$($d.FriendlyName)\"", true);
        CheckUsbIdentity(info, expSize, Arg("serial", ""), Arg("name", ""));
        if (checkPartitions)
        {
            // An error discovering partitions must never be treated as an empty disk.
            string sys = RunPs("$ErrorActionPreference='Stop'; $s=$env:SystemDrive.TrimEnd(':'); if (!$s) { throw 'System drive unavailable' }; @(Get-Partition -DiskNumber " + disk + " -ErrorAction Stop | Where-Object { $_.DriveLetter -and ([string]$_.DriveLetter -eq $s -or (Test-Path ($_.DriveLetter + ':\\pagefile.sys')) -or (Test-Path ($_.DriveLetter + ':\\Windows\\System32\\config\\SYSTEM'))) }).Count", true);
            int count;
            if (!Int32.TryParse(sys, out count) || count != 0) throw new CodeEx("usb_system_disk");
        }
    }

    // Resolve the volume from the open file handle, not the user-entered path.
    // Unknown, spanned or unsupported volumes fail closed before any disk write.
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern uint GetFinalPathNameByHandle(SafeFileHandle h, StringBuilder path, uint capacity, uint flags);
    const uint IOCTL_VOLUME_GET_VOLUME_DISK_EXTENTS = 0x00560000;

    static int SingleExtentDisk(byte[] data, int returned)
    {
        // VOLUME_DISK_EXTENTS / DISK_EXTENT, native x64 layout (helper is x64).
        if (data == null || returned < 32 || returned > data.Length || BitConverter.ToUInt32(data, 0) != 1)
            throw new CodeEx("usb_changed");
        uint n = BitConverter.ToUInt32(data, 8);
        if (n > Int32.MaxValue || BitConverter.ToInt64(data, 16) < 0 || BitConverter.ToInt64(data, 24) <= 0)
            throw new CodeEx("usb_changed");
        return (int)n;
    }
    static string FinalVolumePath(SafeFileHandle h)
    {
        var b = new StringBuilder(32768);
        uint n = GetFinalPathNameByHandle(h, b, (uint)b.Capacity, 1);
        if (n == 0 || n >= (uint)b.Capacity) throw new CodeEx("usb_changed");
        string p = b.ToString();
        const string prefix = @"\\?\Volume{";
        if (!p.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) throw new CodeEx("usb_changed");
        int end = p.IndexOf(@"}\", StringComparison.Ordinal);
        Guid g;
        if (end < prefix.Length || !Guid.TryParse(p.Substring(prefix.Length, end - prefix.Length), out g)) throw new CodeEx("usb_changed");
        return p.Substring(0, end + 1);
    }
    static int VolumeDisk(string path)
    {
        using (var h = CreateFile(path, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
        {
            var bytes = new byte[32]; int returned;
            if (h.IsInvalid || !DeviceIoControl(h, IOCTL_VOLUME_GET_VOLUME_DISK_EXTENTS, null, 0, bytes, bytes.Length, out returned, IntPtr.Zero))
                throw new CodeEx("usb_changed");
            return SingleExtentDisk(bytes, returned);
        }
    }
    static void RequireDifferentDisk(int source, int target)
    {
        if (source < 0 || target < 0 || source == target) throw new CodeEx("usb_changed");
    }
    static void VerifySourceDisk(FileStream source, int target)
    {
        int n = VolumeDisk(FinalVolumePath(source.SafeFileHandle));
        RequireDifferentDisk(n, target);
        // Reject file-backed/virtual/unknown source storage: the backing image
        // could itself reside on the selected removable target.
        string bus = RunPs("$ErrorActionPreference='Stop'; (Get-Disk -Number " + n + " -ErrorAction Stop).BusType", true);
        if (!(bus == "ATA" || bus == "SATA" || bus == "SAS" || bus == "NVMe" || bus == "USB" || bus == "SD" || bus == "MMC"))
            throw new CodeEx("usb_changed");
    }
    static void VerifyDestinationDisk(string letter, int disk)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(letter ?? "", "^[A-Za-z]$") ||
            VolumeDisk(@"\\.\" + letter + ":") != disk) throw new CodeEx("usb_changed");
    }

    static void UsbWrite()
    {
        int disk = ArgI("disk", -1);
        string iso = Arg("iso", ""), mode = Arg("mode", "dd"), label = Arg("label", "BOOT");
        long expSize;
        if (disk < 0 || !File.Exists(iso) || !Int64.TryParse(Arg("size", "0"), out expSize) || expSize <= 0 || (mode != "dd" && mode != "files")) throw new CodeEx("usb_bad_args");
        ValidateUsb(disk, true);
        CheckCancel();
        Progress(0, "preparing", null);
        using (var source = new FileStream(iso, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20))
        {
            VerifySourceDisk(source, disk);
            if (mode == "dd") UsbDd(disk, source);
            else UsbFiles(disk, iso, label, source);
        }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }

    static void ClearDisk(int disk)
    {
        CheckCancel();
        ValidateUsb(disk, true);
        // Repeat identity checks in the same PowerShell operation immediately before writes.
        // Never ignore any error when removing access paths or clearing a disk.
        string serial = PsQ(Arg("serial", "").Trim()), name = PsQ(Arg("name", "").Trim());
        long size = Int64.Parse(Arg("size", "0"));
        RunPs("$ErrorActionPreference='Stop'; $n=" + disk + "; $d=Get-Disk -Number $n -ErrorAction Stop;" +
              "if ($null -eq $d -or @('USB','SD','MMC') -notcontains [string]$d.BusType -or $d.IsBoot -or $d.IsSystem -or $d.Size -ne " + size + " -or ([string]$d.SerialNumber).Trim() -ne " + serial + " -or ([string]$d.FriendlyName).Trim() -ne " + name + ") { throw 'Disk identity changed' };" +
              "$s=$env:SystemDrive.TrimEnd(':'); if (!$s) { throw 'System drive unavailable' }; $parts=@(Get-Partition -DiskNumber $n -ErrorAction Stop);" +
              "if (@($parts | Where-Object { $_.DriveLetter -and ([string]$_.DriveLetter -eq $s -or (Test-Path ($_.DriveLetter + ':\\pagefile.sys')) -or (Test-Path ($_.DriveLetter + ':\\Windows\\System32\\config\\SYSTEM'))) }).Count) { throw 'System partition' };" +
              "$parts | Where-Object DriveLetter | ForEach-Object { Remove-PartitionAccessPath -DiskNumber $n -PartitionNumber $_.PartitionNumber -AccessPath ($_.DriveLetter + ':\\') -ErrorAction Stop };" +
              "Clear-Disk -Number $n -RemoveData -RemoveOEM -Confirm:$false -ErrorAction Stop; Update-Disk -Number $n -ErrorAction Stop", true);
    }

    static void UsbSafetyTest()
    {
        CheckUsbIdentity("USB|False|False|100000|serial|name", 100000, "serial", "name");
        string[] cases = { "", "USB|False|False|100000||name", "USB|True|False|100000|serial|name",
          "USB|False|True|100000|serial|name", "SATA|False|False|100000|serial|name", "USB|False|False|90000|serial|name",
          "USB||False|100000|serial|name", "USB|False|False|100000|other|name", "USB|False|False|100000|serial|other" };
        foreach (string value in cases)
        {
            bool refused = false;
            try { CheckUsbIdentity(value, 100000, "serial", "name"); } catch (CodeEx) { refused = true; }
            if (!refused) throw new Exception("Unsafe identity accepted");
        }
        bool absentRefused = false;
        try { CheckUsbIdentity("USB|False|False|100000||name", 100000, "", "name"); } catch (CodeEx) { absentRefused = true; }
        if (!absentRefused) throw new Exception("Missing device serial accepted");
        Emit("{\"t\":\"result\",\"ok\":true,\"test\":\"synthetic USB identity only\"}");
    }

    [DllImport("kernel32.dll", SetLastError = true)] static extern bool WriteFile(SafeFileHandle h, IntPtr buf, int n, out int done, IntPtr ov);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool ReadFile(SafeFileHandle h, IntPtr buf, int n, out int done, IntPtr ov);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetFilePointerEx(SafeFileHandle h, long dist, out long newPos, int method);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool FlushFileBuffers(SafeFileHandle h);

    // The byte transfer is shared by the device writer and an entirely in-memory
    // test. No test mode can substitute a device or skip ValidateUsb/ClearDisk.
    static void TransferImage(Stream source, long size, bool verify,
        Action<byte[], int> write, Action<byte[], int> read, Action rewind, Action flush,
        Action cancel, Action<long, bool> progress)
    {
        if (size <= 0 || !source.CanRead || !source.CanSeek || source.Length != size) throw new CodeEx("image_unknown");
        const int CH = 1 << 20;
        var buf = new byte[CH]; var rb = new byte[CH];
        for (int pass = 0; pass < (verify ? 2 : 1); pass++)
        {
            cancel(); rewind(); source.Position = 0;
            long done = 0;
            while (done < size)
            {
                cancel();
                int need = (int)Math.Min(CH, size - done), n = 0;
                while (n < need)
                {
                    int r = source.Read(buf, n, need - n);
                    if (r <= 0) throw new CodeEx("image_unknown");
                    n += r;
                }
                int w = (n + 4095) / 4096 * 4096;
                if (w > n) Array.Clear(buf, n, w - n);
                if (pass == 0) write(buf, w);
                else
                {
                    read(rb, w);
                    for (int i = 0; i < w; i++) if (buf[i] != rb[i]) throw new CodeEx("verify_failed");
                }
                done += n; progress(done, pass == 1);
            }
            if (source.Length != size) throw new CodeEx("image_unknown");
            if (pass == 0) flush();
        }
    }

    static void UsbDd(int disk, FileStream src)
    {
        // The caller holds the source open until completion.
        const int CH = 1 << 20;
        {
            long size = src.Length;
            if (size <= 0 || size > Int64.Parse(Arg("size", "0")) - 4095) throw new CodeEx("usb_too_small");
            VerifySourceDisk(src, disk);
            ClearDisk(disk);
            CheckCancel();
            ValidateUsb(disk, false);
            IntPtr raw = Marshal.AllocHGlobal(CH + 4096);
            IntPtr al = new IntPtr((raw.ToInt64() + 4095) / 4096 * 4096);
            try
            {
                using (var h = CreateFile("\\\\.\\PhysicalDrive" + disk, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_NO_BUFFERING | FILE_FLAG_WRITE_THROUGH, IntPtr.Zero))
                {
                    if (h.IsInvalid) throw new COMException("Cannot open disk", Marshal.GetHRForLastWin32Error());
                    ValidateUsb(disk, false);
                    TransferImage(src, size, Arg("verify", "1") == "1",
                        (buf, n) => { int io; Marshal.Copy(buf, 0, al, n); if (!WriteFile(h, al, n, out io, IntPtr.Zero) || io != n) throw new COMException("Write failed", Marshal.GetHRForLastWin32Error()); },
                        (buf, n) => { int io; if (!ReadFile(h, al, n, out io, IntPtr.Zero) || io != n) throw new CodeEx("verify_failed"); Marshal.Copy(al, buf, 0, n); },
                        () => { long pos; if (!SetFilePointerEx(h, 0, out pos, 0) || pos != 0) throw new COMException("Seek failed", Marshal.GetHRForLastWin32Error()); },
                        () => { if (!FlushFileBuffers(h)) throw new COMException("Flush failed", Marshal.GetHRForLastWin32Error()); },
                        CheckCancel,
                        (done, checking) => Progress(checking ? 0.85 + 0.15 * done / size : 0.85 * done / size, checking ? "verifying" : "usbwrite", "\"bytes\":" + done + ",\"size\":" + size));
                    int ret;
                    DeviceIoControl(h, IOCTL_DISK_UPDATE_PROPERTIES, null, 0, null, 0, out ret, IntPtr.Zero);
                }
            }
            finally { Marshal.FreeHGlobal(raw); }
        }
    }

    sealed class UsbFilePlan
    {
        public long Total;
        public string Wim;
    }
    // Pure manifest planner: production builds entries from the mounted ISO, while
    // synthetic tests use only names and sizes, including files over 4 GiB.
    static UsbFilePlan PlanUsbFiles(IEnumerable<KeyValuePair<string, long>> entries, long diskSize)
    {
        var plan = new UsbFilePlan();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var directories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        bool hasEfi = false;
        foreach (var item in entries)
        {
            string rel = (item.Key ?? "").Replace('/', '\\');
            if (String.IsNullOrEmpty(rel) || Path.IsPathRooted(rel) || rel.IndexOf(':') >= 0 || item.Value < 0 || !seen.Add(rel))
                throw new CodeEx("image_unknown");
            // Reject Win32-normalized aliases and reserved device names before any
            // destructive operation. A manifest path cannot also be a directory.
            string[] parts = rel.Split('\\');
            string parent = "";
            for (int i = 0; i < parts.Length; i++)
            {
                string part = parts[i];
                if (String.IsNullOrEmpty(part) || part == "." || part == ".." ||
                    part.Length > 255 || part.StartsWith(" ", StringComparison.Ordinal) ||
                    part.EndsWith(" ", StringComparison.Ordinal) || part.EndsWith(".", StringComparison.Ordinal) ||
                    part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
                    throw new CodeEx("image_unknown");
                string stem = part.Split('.')[0].TrimEnd(' ').ToUpperInvariant();
                if (stem == "CON" || stem == "PRN" || stem == "AUX" || stem == "NUL" ||
                    stem == "CONIN$" || stem == "CONOUT$" ||
                    (stem.Length == 4 && (stem.StartsWith("COM", StringComparison.Ordinal) ||
                     stem.StartsWith("LPT", StringComparison.Ordinal)) && "123456789\u00b9\u00b2\u00b3".IndexOf(stem[3]) >= 0))
                    throw new CodeEx("image_unknown");
                parent = parent.Length == 0 ? part : parent + "\\" + part;
                if (i < parts.Length - 1)
                {
                    if (seen.Contains(parent)) throw new CodeEx("image_unknown");
                    directories.Add(parent);
                }
                else if (directories.Contains(parent)) throw new CodeEx("image_unknown");
            }
            long len = item.Value;
            if (plan.Total > Int64.MaxValue - len) throw new CodeEx("usb_too_small");
            plan.Total += len;
            if (len > 0xFFFFFFFFL)
            {
                if (String.Equals(rel, @"sources\install.wim", StringComparison.OrdinalIgnoreCase)) plan.Wim = rel;
                else throw new CodeEx("usb_file_too_big");
            }
            if (len > 0 && (String.Equals(rel, @"efi\boot\bootx64.efi", StringComparison.OrdinalIgnoreCase) ||
                String.Equals(rel, @"efi\boot\bootia32.efi", StringComparison.OrdinalIgnoreCase) ||
                String.Equals(rel, @"efi\boot\bootaa64.efi", StringComparison.OrdinalIgnoreCase) ||
                String.Equals(rel, @"efi\boot\bootarm.efi", StringComparison.OrdinalIgnoreCase))) hasEfi = true;
        }
        if (!hasEfi) throw new CodeEx("image_unknown");
        if (diskSize <= 2L * 1024 * 1024) throw new CodeEx("usb_too_small");
        long capacity = Math.Min(diskSize - 2L * 1024 * 1024, 32L * 1024 * 1024 * 1024 - 4L * 1024 * 1024);
        if (plan.Total <= 0 || plan.Total > capacity - 64L * 1024 * 1024) throw new CodeEx("usb_too_small");
        return plan;
    }

    static void ExpectUsbFailure(Action work, string code)
    {
        try { work(); }
        catch (CodeEx e) { if (e.Code == code) return; throw; }
        throw new Exception("Expected fail-closed USB result: " + code);
    }

    static void UsbSyntheticStorageTest()
    {
        // In-memory raw image, with an unaligned final block; no device opened.
        byte[] source = new byte[(1 << 20) + 37];
        for (int i = 0; i < source.Length; i++) source[i] = (byte)(i % 251);
        using (var image = new MemoryStream(source, false))
        using (var media = new MemoryStream())
        {
            int flushed = 0;
            Action<byte[], int> writer = (buf, n) => media.Write(buf, 0, n);
            Action<byte[], int> reader = (buf, n) => { if (media.Read(buf, 0, n) != n) throw new CodeEx("verify_failed"); };
            Action rewind = () => media.Position = 0;
            TransferImage(image, source.Length, true, writer, reader, rewind, () => { flushed++; }, () => {}, (n, check) => {});
            var bytes = media.ToArray();
            if (flushed != 1 || bytes.Length != (1 << 20) + 4096) throw new Exception("Incorrect synthetic media length/flush");
            for (int i = 0; i < bytes.Length; i++)
                if (bytes[i] != (i < source.Length ? source[i] : 0)) throw new Exception("Incorrect synthetic media content or padding");
            ExpectUsbFailure(() => TransferImage(image, source.Length, true, writer,
                (buf, n) => { reader(buf, n); buf[0] ^= 1; }, rewind, () => {}, () => {}, (n, check) => {}), "verify_failed");
            ExpectUsbFailure(() => TransferImage(image, source.Length + 1, true, writer, reader, rewind, () => {}, () => {}, (n, check) => {}), "image_unknown");
            ExpectUsbFailure(() => TransferImage(image, source.Length, true, writer, reader, rewind, () => {}, () => { throw new CodeEx("cancelled"); }, (n, check) => {}), "cancelled");
        }
        // Synthetic extent parser and source/target gate, no volume handles.
        var extent = new byte[32];
        extent[0] = 1; extent[8] = 7; extent[24] = 1;
        if (SingleExtentDisk(extent, 32) != 7) throw new Exception("Extent disk mismatch");
        RequireDifferentDisk(7, 8);
        ExpectUsbFailure(() => RequireDifferentDisk(7, 7), "usb_changed");
        ExpectUsbFailure(() => RequireDifferentDisk(-1, 7), "usb_changed");
        ExpectUsbFailure(() => SingleExtentDisk(extent, 31), "usb_changed");
        extent[0] = 2;
        ExpectUsbFailure(() => SingleExtentDisk(extent, 32), "usb_changed");
        extent[0] = 1; extent[24] = 0;
        ExpectUsbFailure(() => SingleExtentDisk(extent, 32), "usb_changed");
        var efi = new KeyValuePair<string,long>(@"efi\boot\bootx64.efi", 1024);
        var wim = new KeyValuePair<string,long>(@"sources\install.wim", 5L * 1024 * 1024 * 1024);
        long disk = 16L * 1024 * 1024 * 1024;
        var plan = PlanUsbFiles(new[] {efi, wim}, disk);
        if (plan.Wim != wim.Key || plan.Total != efi.Value + wim.Value) throw new Exception("Incorrect synthetic UEFI plan");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {wim}, disk), "image_unknown");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {new KeyValuePair<string,long>(efi.Key,0)}, disk), "image_unknown");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, new KeyValuePair<string,long>(@"..\evil",1)}, disk), "image_unknown");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, efi}, disk), "image_unknown");
        foreach (string invalid in new[] { @"a\NUL.txt", @"COM1.bin", "LPT\u00b9.txt", @"a.\file", @"a \file", @" a\file", "CONOUT$", "file." })
            ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, new KeyValuePair<string,long>(invalid,1)}, disk), "image_unknown");
        var dirFile = new KeyValuePair<string,long>(@"extra\child.bin", 1);
        var parentFile = new KeyValuePair<string,long>("EXTRA", 1);
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, dirFile, parentFile}, disk), "image_unknown");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, parentFile, dirFile}, disk), "image_unknown");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, new KeyValuePair<string,long>("too-big.iso",wim.Value)}, disk), "usb_file_too_big");
        ExpectUsbFailure(() => PlanUsbFiles(new[] {efi, wim}, 1024), "usb_too_small");
        Emit("{\"t\":\"result\",\"ok\":true,\"test\":\"synthetic storage transfer and UEFI plan only\"}");
    }

    static void UsbFiles(int disk, string iso, string label, FileStream source)
    {
        var lb = new StringBuilder();
        foreach (char c in label.ToUpperInvariant()) if (((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_') && lb.Length < 11) lb.Append(c);
        label = lb.ToString();
        if (label == "") label = "BOOT";
        // Refuse an image already attached by someone else; unmount only our own mount.
        if (!String.Equals(Path.GetExtension(iso), ".iso", StringComparison.OrdinalIgnoreCase)) throw new CodeEx("image_unknown");
        string image = PsQ(Path.GetFullPath(iso));
        string attached = RunPs("$ErrorActionPreference='Stop'; (Get-DiskImage -ImagePath " + image + " -ErrorAction Stop).Attached", true);
        bool wasAttached;
        if (!Boolean.TryParse(attached, out wasAttached) || wasAttached) throw new CodeEx("image_unknown");
        RunPs("$ErrorActionPreference='Stop'; Mount-DiskImage -ImagePath " + image + " -StorageType ISO -Access ReadOnly -ErrorAction Stop | Out-Null", true);
        try
        {
            string src = RunPs("$ErrorActionPreference='Stop'; (Get-DiskImage -ImagePath " + image + " -ErrorAction Stop | Get-Volume -ErrorAction Stop).DriveLetter", true).Trim();
            if (!System.Text.RegularExpressions.Regex.IsMatch(src, "^[A-Za-z]$")) throw new CodeEx("image_unknown");
            string root = src + ":\\";
            var files = Directory.GetFiles(root, "*", SearchOption.AllDirectories);
            var entries = new List<KeyValuePair<string,long>>();
            foreach (var x in files)
            {
                if (!x.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new CodeEx("image_unknown");
                entries.Add(new KeyValuePair<string,long>(x.Substring(root.Length), new FileInfo(x).Length));
            }
            // Only UEFI file-copy mode. All source planning finishes before clearing.
            var plan = PlanUsbFiles(entries, Int64.Parse(Arg("size", "0")));
            long total = plan.Total;
            string wim = plan.Wim == null ? null : Path.Combine(root, plan.Wim);
            CheckCancel();
            Progress(0.01, "usbformat", null);
            VerifySourceDisk(source, disk);
            ClearDisk(disk);
            ValidateUsb(disk, false);
            string dst = RunPs("$ErrorActionPreference='Stop';$n=" + disk + ";Initialize-Disk -Number $n -PartitionStyle MBR -ErrorAction Stop;" +
                "$d=Get-Disk -Number $n; if ($d.PartitionStyle -ne 'MBR') { Set-Disk -Number $n -PartitionStyle MBR };" +
                "$sz=[Math]::Min($d.Size - 2MB, 32GB - 4MB);" +
                "$p=New-Partition -DiskNumber $n -Size $sz -IsActive -AssignDriveLetter;" +
                "Start-Sleep -Seconds 2;" +
                "$null=Format-Volume -DriveLetter $p.DriveLetter -FileSystem FAT32 -NewFileSystemLabel " + PsQ(label) + " -Confirm:$false -Force;" +
                "(Get-Partition -DiskNumber $n -PartitionNumber $p.PartitionNumber).DriveLetter", true).Trim();
            VerifyDestinationDisk(dst, disk);
            ValidateUsb(disk, false);
            string droot = dst + ":\\";
            if (total > new DriveInfo(droot).AvailableFreeSpace) throw new CodeEx("usb_too_small");
            long done = 0;
            var buf = new byte[1 << 20];
            foreach (var x in files)
            {
                if (x == wim) continue;
                VerifyDestinationDisk(dst, disk);
                string rel = x.Substring(root.Length);
                string to = Path.Combine(droot, rel);
                Directory.CreateDirectory(Path.GetDirectoryName(to));
                using (var a = new FileStream(x, FileMode.Open, FileAccess.Read, FileShare.Read, buf.Length))
                using (var b = new FileStream(to, FileMode.Create, FileAccess.Write, FileShare.None, buf.Length))
                {
                    int r;
                    while ((r = a.Read(buf, 0, buf.Length)) > 0)
                    {
                        CheckCancel();
                        b.Write(buf, 0, r); done += r;
                        Progress(0.03 + 0.9 * done / Math.Max(1, total), "usbwrite", "\"bytes\":" + done + ",\"size\":" + total);
                    }
                }
                try { File.SetAttributes(to, FileAttributes.Normal); } catch { }
            }
            if (wim != null)
            {
                // install.wim większy niż 4 GB nie mieści się na FAT32 – dzielimy go na części .swm (Instalator Windows je rozpoznaje)
                VerifyDestinationDisk(dst, disk);
                ValidateUsb(disk, false);
                long wl = new FileInfo(wim).Length;
                string dism = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "dism.exe");
                var rx = new System.Text.RegularExpressions.Regex(@"(\d+(?:[.,]\d+)?)%");
                long baseDone = done;
                int code = RunExe(dism, "/Split-Image /ImageFile:\"" + wim + "\" /SWMFile:\"" + Path.Combine(droot, "sources\\install.swm") + "\" /FileSize:3800", (line) =>
                {
                    var m = rx.Match(line);
                    if (m.Success) { double pc = double.Parse(m.Groups[1].Value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture) / 100; Progress(0.03 + 0.9 * (baseDone + pc * wl) / Math.Max(1, total), "splitting", null); }
                });
                if (code != 0) throw new CodeEx("usb_split_failed");
            }
            // UEFI: files only; never execute programs from the mounted image.
        }
        finally
        {
            try { RunPs("Dismount-DiskImage -ImagePath " + PsQ(iso) + " | Out-Null", false); } catch { }
        }
    }

    // ───────────────────────── surowy odczyt napędu (Win32) ─────────────────────────
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr sec, uint disp, uint flags, IntPtr tmpl);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool DeviceIoControl(SafeFileHandle h, uint code, byte[] inBuf, int inSize, byte[] outBuf, int outSize, out int returned, IntPtr ov);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool DeviceIoControl(SafeFileHandle h, uint code, IntPtr inBuf, int inSize, IntPtr outBuf, int outSize, out int returned, IntPtr ov);
    const uint GENERIC_READ = 0x80000000, FILE_SHARE_READ = 1, FILE_SHARE_WRITE = 2, OPEN_EXISTING = 3;
    const uint IOCTL_CDROM_READ_TOC = 0x00024000, IOCTL_CDROM_READ_TOC_EX = 0x00024054, IOCTL_CDROM_RAW_READ = 0x0002403E;
    const uint IOCTL_DISK_GET_LENGTH_INFO = 0x0007405C, IOCTL_STORAGE_EJECT_MEDIA = 0x002D4808, IOCTL_STORAGE_LOAD_MEDIA = 0x002D480C;
    const uint FSCTL_ALLOW_EXTENDED_DASD_IO = 0x00090083;

    static SafeFileHandle OpenDrive(string letter)
    {
        letter = (letter ?? "").Trim().TrimEnd(':', '\\');
        var h = CreateFile("\\\\.\\" + letter + ":", GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero);
        if (h.IsInvalid) throw new COMException("Cannot open drive", Marshal.GetHRForLastWin32Error());
        return h;
    }

    class Track { public int Num; public int Lba; public bool Data; public int End; }

    static List<Track> ReadToc(SafeFileHandle h, out int leadout)
    {
        var buf = new byte[804];
        int ret;
        leadout = 0;
        if (!DeviceIoControl(h, IOCTL_CDROM_READ_TOC, null, 0, buf, buf.Length, out ret, IntPtr.Zero)) return null;
        int first = buf[2], last = buf[3];
        var list = new List<Track>();
        for (int i = 0; i <= last - first + 1 && i < 100; i++)
        {
            int o = 4 + i * 8;
            int ctlLow = buf[o + 1] & 0xF;
            int num = buf[o + 2];
            int lba = ((buf[o + 5] * 60) + buf[o + 6]) * 75 + buf[o + 7] - 150;
            // TRACK_DATA: UCHAR Control:4 (młodsze bity), Adr:4 (starsze bity)
            bool data = (ctlLow & 0x4) != 0;
            if (num == 0xAA) { leadout = lba; break; }
            list.Add(new Track { Num = num, Lba = lba, Data = data });
        }
        for (int i = 0; i < list.Count; i++)
        {
            int next = i + 1 < list.Count ? list[i + 1].Lba : leadout;
            // CD-Extra: ostatnia ścieżka audio kończy się 11400 sektorów przed sesją danych
            if (!list[i].Data && i + 1 < list.Count && list[i + 1].Data) next -= 11400;
            list[i].End = next;
        }
        return list;
    }

    static string TocJson(string letter, bool withText)
    {
        SafeFileHandle h = null;
        try
        {
            h = OpenDrive(letter);
            int leadout;
            var t = ReadToc(h, out leadout);
            if (t == null) return null;
            var parts = new List<string>();
            foreach (var x in t) parts.Add("{\"n\":" + x.Num + ",\"lba\":" + x.Lba + ",\"end\":" + x.End + ",\"data\":" + (x.Data ? "true" : "false") + "}");
            string s = "\"leadout\":" + leadout + ",\"tracks\":[" + string.Join(",", parts.ToArray()) + "]";
            if (withText)
            {
                try { s += ",\"cdtext\":" + CdText(h); } catch { }
            }
            return s;
        }
        catch { return null; }
        finally { if (h != null) h.Dispose(); }
    }

    // CD-Text: paczki po 18 bajtów, typ 0x80 = tytuł, 0x81 = wykonawca. Tekst jest ciągiem napisów zakończonych zerem.
    static string CdText(SafeFileHandle h)
    {
        var inb = new byte[4]; inb[0] = 5; // CDROM_READ_TOC_EX_FORMAT_CDTEXT
        var outb = new byte[4 + 18 * 255 * 8];
        int ret;
        if (!DeviceIoControl(h, IOCTL_CDROM_READ_TOC_EX, inb, 4, outb, outb.Length, out ret, IntPtr.Zero) || ret < 4) return "null";
        int len = (outb[0] << 8) | outb[1];
        int packs = Math.Min((len - 2) / 18, (ret - 4) / 18);
        var title = new List<byte>(); var perf = new List<byte>();
        int tStart = -1, pStart = -1;
        for (int i = 0; i < packs; i++)
        {
            int o = 4 + i * 18;
            int type = outb[o], trk = outb[o + 1] & 0x7F, block = (outb[o + 3] >> 4) & 0x7;
            bool dbcs = (outb[o + 3] & 0x80) != 0;
            if (block != 0 || dbcs) continue;
            if (type == 0x80) { if (tStart < 0) tStart = trk; for (int k = 0; k < 12; k++) title.Add(outb[o + 4 + k]); }
            else if (type == 0x81) { if (pStart < 0) pStart = trk; for (int k = 0; k < 12; k++) perf.Add(outb[o + 4 + k]); }
        }
        return "{\"title\":" + TextList(title, tStart) + ",\"performer\":" + TextList(perf, pStart) + "}";
    }
    static string TextList(List<byte> b, int start)
    {
        if (start < 0) return "[]";
        var enc = Encoding.GetEncoding(28591); // ISO-8859-1
        var res = new List<string>();
        var cur = new List<byte>();
        string prev = "";
        foreach (var x in b)
        {
            if (x == 0)
            {
                string s = enc.GetString(cur.ToArray());
                if (s == "\t") s = prev;
                res.Add(s); prev = s; cur.Clear();
            }
            else cur.Add(x);
        }
        var parts = new List<string>();
        // indeks 0 = album, potem ścieżki; gdy pierwsza paczka nie zaczyna się od 0, uzupełniamy pustymi
        for (int i = 0; i < start; i++) parts.Add("\"\"");
        foreach (var s in res) parts.Add(Q(s.Trim()));
        return "[" + string.Join(",", parts.ToArray()) + "]";
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct RAW_READ_INFO { public long DiskOffset; public uint SectorCount; public int TrackMode; }

    static bool ReadAudio(SafeFileHandle h, int lba, int count, byte[] dst, int dstOff)
    {
        var info = new RAW_READ_INFO { DiskOffset = (long)lba * 2048, SectorCount = (uint)count, TrackMode = 2 /* CDDA */ };
        int isz = Marshal.SizeOf(typeof(RAW_READ_INFO));
        IntPtr pin = Marshal.AllocHGlobal(isz), pout = Marshal.AllocHGlobal(count * 2352);
        try
        {
            Marshal.StructureToPtr(info, pin, false);
            int ret;
            for (int attempt = 0; attempt < 3; attempt++)
            {
                if (DeviceIoControl(h, IOCTL_CDROM_RAW_READ, pin, isz, pout, count * 2352, out ret, IntPtr.Zero) && ret >= count * 2352)
                {
                    Marshal.Copy(pout, dst, dstOff, count * 2352);
                    return true;
                }
                Thread.Sleep(50);
            }
            return false;
        }
        finally { Marshal.FreeHGlobal(pin); Marshal.FreeHGlobal(pout); }
    }

    // Zgrywanie jednej ścieżki do WAV, z korektą przesunięcia odczytu i sumami AccurateRip (v1 i v2).
    static void Rip()
    {
        string letter = Arg("drive", "");
        int trackNo = ArgI("track", 1);
        string outp = Arg("out", "");
        int offset = ArgI("offset", 0);        // przesunięcie odczytu napędu w próbkach
        bool secure = ArgB("secure");          // podwójny odczyt i porównanie
        int speedKB = ArgI("speed", 0);        // KB/s odczytu, 0 = bez zmian (np. 706 = 4×)
        using (var h = OpenDrive(letter))
        {
            if (speedKB > 0) SetReadSpeed(h, speedKB);
            int leadout;
            var toc = ReadToc(h, out leadout);
            if (toc == null) throw new CodeEx("no_media");
            var audio = toc.FindAll(x => !x.Data);
            int idx = audio.FindIndex(x => x.Num == trackNo);
            if (idx < 0) throw new CodeEx("no_track");
            var tr = audio[idx];
            int discEnd = audio[audio.Count - 1].End;
            long startSample = (long)tr.Lba * 588 + offset, endSample = (long)tr.End * 588 + offset;
            long samples = endSample - startSample;
            long bytes = samples * 4;
            bool firstT = idx == 0, lastT = idx == audio.Count - 1;
            uint arv1 = 0, arLo = 0, arHi = 0; uint crc32 = 0xFFFFFFFF;
            long checkStart = firstT ? 5 * 588 : 1, checkEnd = lastT ? samples - 5 * 588 : samples;
            long mult = 1;
            int suspicious = 0;
            string tmp = outp + ".part";
            const int CHUNK = 20;
            var a = new byte[CHUNK * 2352]; var b = new byte[CHUNK * 2352];
            using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
            {
                WriteWavHeader(fs, bytes);
                long firstSector = (long)Math.Floor(startSample / 588.0);
                long lastSector = (long)Math.Ceiling(endSample / 588.0); // wyłącznie
                long skip = (startSample - firstSector * 588) * 4;          // bajtów do pominięcia w pierwszym sektorze
                long remaining = bytes;
                for (long sec = firstSector; sec < lastSector && remaining > 0; sec += CHUNK)
                {
                    int cnt = (int)Math.Min(CHUNK, lastSector - sec);
                    // poza obszarem płyty (przed początkiem lub za końcem audio) – cisza, bez odczytu
                    int lo = (int)Math.Max(sec, 0), hi = (int)Math.Min(sec + cnt, discEnd);
                    Array.Clear(a, 0, cnt * 2352);
                    if (hi > lo)
                    {
                        int off = (int)(lo - sec) * 2352;
                        if (!ReadAudio(h, lo, hi - lo, a, off))
                        {
                            // pojedyncze sektory, żeby ominąć uszkodzone miejsce
                            for (int s1 = lo; s1 < hi; s1++) if (!ReadAudio(h, s1, 1, a, (int)(s1 - sec) * 2352)) suspicious++;
                        }
                        else if (secure)
                        {
                            Array.Clear(b, 0, cnt * 2352);
                            bool same = ReadAudio(h, lo, hi - lo, b, off) && Same(a, b, off, (hi - lo) * 2352);
                            int tries = 0;
                            while (!same && tries++ < 4)
                            {
                                Array.Copy(b, off, a, off, (hi - lo) * 2352);
                                same = ReadAudio(h, lo, hi - lo, b, off) && Same(a, b, off, (hi - lo) * 2352);
                            }
                            if (!same) suspicious += hi - lo;
                        }
                    }
                    int start = 0, n = cnt * 2352;
                    if (sec == firstSector) { start = (int)skip; n -= start; }
                    if (n > remaining) n = (int)remaining;
                    // sumy kontrolne
                    for (int i = start; i + 3 < start + n; i += 4)
                    {
                        uint smp = (uint)(a[i] | (a[i + 1] << 8) | (a[i + 2] << 16) | (a[i + 3] << 24));
                        if (mult >= checkStart && mult <= checkEnd)
                        {
                            arv1 += (uint)(smp * (uint)mult);
                            ulong prod = (ulong)smp * (ulong)mult;
                            arLo += (uint)(prod & 0xFFFFFFFF); arHi += (uint)(prod >> 32);
                        }
                        mult++;
                    }
                    crc32 = Crc32(crc32, a, start, n);
                    fs.Write(a, start, n);
                    remaining -= n;
                    Progress(1.0 - (double)remaining / bytes, "reading", "\"track\":" + trackNo);
                }
            }
            if (File.Exists(outp)) File.Delete(outp);
            File.Move(tmp, outp);
            Emit("{\"t\":\"result\",\"ok\":true,\"out\":" + Q(outp) + ",\"ar1\":" + Q(arv1.ToString("x8")) + ",\"ar2\":" + Q(((uint)(arLo + arHi)).ToString("x8")) + ",\"crc\":" + Q((crc32 ^ 0xFFFFFFFF).ToString("X8")) + ",\"suspicious\":" + suspicious + "}");
        }
    }
    const uint IOCTL_CDROM_SET_SPEED = 0x00024060;
    static void SetReadSpeed(SafeFileHandle h, int kb)
    {
        // CDROM_SET_SPEED: RequestType (0 = CdromSetSpeed), ReadSpeed, WriteSpeed (KB/s, 0xFFFF = maks.), RotationControl
        var b = new byte[12];
        BitConverter.GetBytes(0).CopyTo(b, 0);
        BitConverter.GetBytes((ushort)Math.Min(0xFFFF, kb)).CopyTo(b, 4);
        BitConverter.GetBytes((ushort)0xFFFF).CopyTo(b, 6);
        BitConverter.GetBytes(0).CopyTo(b, 8);
        int ret; DeviceIoControl(h, IOCTL_CDROM_SET_SPEED, b, b.Length, null, 0, out ret, IntPtr.Zero);
    }
    static bool Same(byte[] a, byte[] b, int off, int n) { for (int i = off; i < off + n; i++) if (a[i] != b[i]) return false; return true; }

    static void WriteWavHeader(Stream s, long dataBytes)
    {
        var w = new BinaryWriter(s);
        w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write((uint)(36 + dataBytes)); w.Write(Encoding.ASCII.GetBytes("WAVE"));
        w.Write(Encoding.ASCII.GetBytes("fmt ")); w.Write(16); w.Write((short)1); w.Write((short)2); w.Write(44100); w.Write(44100 * 4); w.Write((short)4); w.Write((short)16);
        w.Write(Encoding.ASCII.GetBytes("data")); w.Write((uint)dataBytes);
        w.Flush();
    }

    static uint[] crcTable;
    static uint Crc32(uint crc, byte[] buf, int off, int n)
    {
        if (crcTable == null)
        {
            crcTable = new uint[256];
            for (uint i = 0; i < 256; i++) { uint c = i; for (int k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xEDB88320 ^ (c >> 1) : c >> 1; crcTable[i] = c; }
        }
        for (int i = off; i < off + n; i++) crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >> 8);
        return crc;
    }

    // Kopia płyty z danymi do ISO (sektor po sektorze, 2048 B).
    // Test powierzchni: czyta całą płytę bloczkami, mierzy czas i zapisuje mapę komórek
    // (0 = dobry, 1 = wolny/odczytany za którymś razem, 2 = nieczytelny).
    class Range { public int Start; public int Count; public bool Audio; }
    static void Scan()
    {
        string letter = Arg("drive", "");
        int cellsN = ArgI("cells", 400);
        int speedKB = ArgI("speed", 0);
        using (var h = OpenDrive(letter))
        {
            int ret;
            DeviceIoControl(h, FSCTL_ALLOW_EXTENDED_DASD_IO, null, 0, null, 0, out ret, IntPtr.Zero);
            if (speedKB > 0) SetReadSpeed(h, speedKB);
            var ranges = new List<Range>();
            int leadout;
            var toc = ReadToc(h, out leadout);
            bool anyAudio = false;
            if (toc != null) foreach (var t in toc) if (!t.Data) { anyAudio = true; ranges.Add(new Range { Start = t.Lba, Count = Math.Max(0, t.End - t.Lba), Audio = true }); }
            long len = DiscLength(h);
            if (len > 0)
            {
                int dataSectors = (int)(len / 2048);
                // na płycie audio długość woluminu to cała płyta, a dane czytamy tylko gdy jest ścieżka danych
                bool hasData = toc == null || toc.Count == 0 || toc.Exists(t => t.Data);
                if (hasData) ranges.Add(new Range { Start = 0, Count = dataSectors, Audio = false });
            }
            long total = 0; foreach (var r in ranges) total += r.Count;
            if (total <= 0) throw new CodeEx("no_media");
            if (cellsN < 10) cellsN = 10;
            var cells = new int[cellsN];
            for (int i = 0; i < cellsN; i++) cells[i] = -1;
            long done = 0; int bad = 0, slow = 0;
            var sw = System.Diagnostics.Stopwatch.StartNew();
            var blk = Stopwatch2();
            var buf = new byte[32 * 2352];
            double lastEmit = 0;
            Emit("{\"t\":\"scan-start\",\"sectors\":" + total + ",\"cells\":" + cellsN + ",\"audio\":" + (anyAudio ? "true" : "false") + "}");
            using (var fs = new FileStream(h, FileAccess.Read, 1, false))
            {
                foreach (var r in ranges)
                {
                    int per = r.Audio ? 26 : 32;
                    for (int s = 0; s < r.Count; )
                    {
                        int n = Math.Min(per, r.Count - s);
                        int lba = r.Start + s;
                        blk.Restart();
                        bool ok = ReadBlock(fs, h, r.Audio, lba, n, buf);
                        double ms = blk.Elapsed.TotalMilliseconds;
                        int status = ok ? (ms > 1500 ? 1 : 0) : 2;
                        int nb = 0;
                        if (!ok)
                        {
                            // sektor po sektorze: część może się jeszcze odczytać
                            for (int k = 0; k < n; k++)
                            {
                                bool sOk = false;
                                for (int a = 0; a < 2 && !sOk; a++) sOk = ReadBlock(fs, h, r.Audio, lba + k, 1, buf);
                                if (!sOk) nb++;
                            }
                            status = nb == 0 ? 1 : 2;
                        }
                        bad += nb;
                        if (status == 1) slow += n;
                        long cellA = done * cellsN / total, cellB = Math.Min(cellsN - 1, (done + n - 1) * cellsN / total);
                        for (long c = cellA; c <= cellB; c++)
                        {
                            if (status > cells[c]) cells[c] = status;
                            if (cells[c] < 0) cells[c] = 0;
                        }
                        done += n; s += n;
                        double p = (double)done / total;
                        if (p - lastEmit >= 0.0025 || done == total || status > 0)
                        {
                            lastEmit = p;
                            double secs = sw.Elapsed.TotalSeconds;
                            double kbps = secs > 0 ? done * (r.Audio ? 2352.0 : 2048.0) / 1024 / secs : 0;
                            Progress(p, "scanning", "\"cell\":" + cellB + ",\"s\":" + cells[cellB] + ",\"bad\":" + bad + ",\"slow\":" + slow + ",\"kbps\":" + N(kbps) + ",\"lba\":" + lba);
                        }
                    }
                }
            }
            var sb = new StringBuilder();
            foreach (var c in cells) sb.Append(c < 0 ? '0' : (char)('0' + c));
            Emit("{\"t\":\"result\",\"ok\":true,\"sectors\":" + total + ",\"bad\":" + bad + ",\"slow\":" + slow + ",\"secs\":" + N(sw.Elapsed.TotalSeconds) + ",\"map\":" + Q(sb.ToString()) + ",\"audio\":" + (anyAudio ? "true" : "false") + "}");
        }
    }
    static System.Diagnostics.Stopwatch Stopwatch2() { return new System.Diagnostics.Stopwatch(); }
    static bool ReadBlock(FileStream fs, SafeFileHandle h, bool audio, int lba, int n, byte[] buf)
    {
        if (audio) return ReadAudioOnce(h, lba, n, buf);
        try
        {
            fs.Position = (long)lba * 2048;
            int want = n * 2048, got = 0;
            while (got < want) { int r = fs.Read(buf, got, want - got); if (r <= 0) return false; got += r; }
            return true;
        }
        catch (IOException) { return false; }
        catch (UnauthorizedAccessException) { return false; }
    }
    static bool ReadAudioOnce(SafeFileHandle h, int lba, int count, byte[] dst)
    {
        var info = new RAW_READ_INFO { DiskOffset = (long)lba * 2048, SectorCount = (uint)count, TrackMode = 2 };
        int isz = Marshal.SizeOf(typeof(RAW_READ_INFO));
        IntPtr pin = Marshal.AllocHGlobal(isz), pout = Marshal.AllocHGlobal(count * 2352);
        try
        {
            Marshal.StructureToPtr(info, pin, false);
            int ret;
            return DeviceIoControl(h, IOCTL_CDROM_RAW_READ, pin, isz, pout, count * 2352, out ret, IntPtr.Zero) && ret >= count * 2352;
        }
        finally { Marshal.FreeHGlobal(pin); Marshal.FreeHGlobal(pout); }
    }

    static void IsoFromDisc()
    {
        string letter = Arg("drive", ""), outp = Arg("out", "");
        using (var h = OpenDrive(letter))
        {
            int ret;
            DeviceIoControl(h, FSCTL_ALLOW_EXTENDED_DASD_IO, null, 0, null, 0, out ret, IntPtr.Zero);
            long size = DiscLength(h);
            if (size <= 0) throw new CodeEx("no_media");
            string tmp = outp + ".part";
            using (var src = new FileStream(h, FileAccess.Read, 1, false))
            using (var dst = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
            {
                var buf = new byte[32 * 2048]; long done = 0; int bad = 0;
                while (done < size)
                {
                    int want = (int)Math.Min(buf.Length, size - done);
                    int r;
                    try { src.Position = done; r = src.Read(buf, 0, want); }
                    catch (IOException)
                    {
                        // nieczytelny fragment: próbujemy sektor po sektorze, a nieczytelne wypełniamy zerami
                        r = 0;
                        for (int k = 0; k < want; k += 2048)
                        {
                            try { src.Position = done + k; if (src.Read(buf, k, 2048) < 2048) throw new IOException(); }
                            catch (IOException) { Array.Clear(buf, k, 2048); bad++; }
                        }
                        r = want;
                    }
                    if (r <= 0) break;
                    dst.Write(buf, 0, r); done += r;
                    if ((done & ((16 << 20) - 1)) < r) Progress((double)done / size, "reading", "\"bytes\":" + done + ",\"size\":" + size);
                }
                Progress(1, "reading", null);
                if (bad > 0) Emit("{\"t\":\"warn\",\"code\":\"bad_sectors\",\"count\":" + bad + "}");
            }
            if (File.Exists(outp)) File.Delete(outp);
            File.Move(tmp, outp);
            Emit("{\"t\":\"result\",\"ok\":true,\"out\":" + Q(outp) + ",\"size\":" + size + "}");
        }
    }
    static long DiscLength(SafeFileHandle h)
    {
        var b = new byte[8]; int ret;
        if (DeviceIoControl(h, IOCTL_DISK_GET_LENGTH_INFO, null, 0, b, 8, out ret, IntPtr.Zero)) return BitConverter.ToInt64(b, 0);
        return 0;
    }
    static string HashDisc(string letter, long size)
    {
        // po nagraniu napęd potrzebuje chwili, żeby znów odczytać płytę
        for (int i = 0; i < 60; i++)
        {
            try { using (var t = OpenDrive(letter)) { if (DiscLength(t) >= size) break; } } catch { }
            Progress(0, "verifying", null); Thread.Sleep(1000);
        }
        using (var h = OpenDrive(letter))
        using (var src = new FileStream(h, FileAccess.Read, 1, false))
        using (var sha = SHA256.Create())
        {
            int ret;
            DeviceIoControl(h, FSCTL_ALLOW_EXTENDED_DASD_IO, null, 0, null, 0, out ret, IntPtr.Zero);
            var buf = new byte[32 * 2048]; long done = 0;
            while (done < size)
            {
                int want = (int)Math.Min(buf.Length, size - done);
                int r = src.Read(buf, 0, want);
                if (r <= 0) break;
                sha.TransformBlock(buf, 0, r, null, 0); done += r;
                if ((done & ((16 << 20) - 1)) < r) Progress((double)done / size, "verifying", null);
            }
            sha.TransformFinalBlock(buf, 0, 0);
            return done == size ? BitConverter.ToString(sha.Hash) : "short";
        }
    }

    static void Tray(bool eject)
    {
        try
        {
            dynamic rec = Recorder(Arg("drive", ""));
            if (eject) rec.EjectMedia(); else rec.CloseTray();
        }
        catch
        {
            using (var h = OpenDrive(Arg("drive", "")))
            {
                int ret;
                DeviceIoControl(h, eject ? IOCTL_STORAGE_EJECT_MEDIA : IOCTL_STORAGE_LOAD_MEDIA, null, 0, null, 0, out ret, IntPtr.Zero);
            }
        }
        Emit("{\"t\":\"result\",\"ok\":true}");
    }
}
