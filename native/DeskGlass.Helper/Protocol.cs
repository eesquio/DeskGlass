using System.Text;
using System.Text.Json;

namespace DeskGlass.Helper;

/// <summary>
/// Protocolo: pedido {"id":1,"method":"drives.list","params":{…}} → resposta {"id":1,"result":…} ou
/// {"id":1,"error":{"code":"…","message":"…"}}. Sem reflexão (compatível com Native AOT).
/// </summary>
public static class Protocol
{
    public const string Version = "1";

    public static string Handle(string line)
    {
        long? id = null;
        try
        {
            using var doc = JsonDocument.Parse(line);
            var root = doc.RootElement;
            if (root.TryGetProperty("id", out var idEl) && idEl.ValueKind == JsonValueKind.Number)
                id = idEl.GetInt64();
            var method = root.TryGetProperty("method", out var m) ? m.GetString() : null;
            var p = root.TryGetProperty("params", out var pEl) ? pEl : default;
            return method switch
            {
                "ping" => Respond(id, w => { w.WriteStartObject(); w.WriteString("version", Version); w.WriteEndObject(); }),
                "drives.list" => Respond(id, SystemInfo.WriteDrives),
                "net.sample" => Respond(id, SystemInfo.WriteNetSample),
                "hardware.sample" => Respond(id, Hardware.WriteSample),
                "audio.state" => Respond(id, Audio.WriteState),
                "audio.setMaster" => Run(id, p, Audio.SetMaster),
                "audio.setApp" => Run(id, p, Audio.SetApp),
                "audio.setDevice" => Run(id, p, Audio.SetDevice),
                "radios.state" => Respond(id, Radios.WriteState),
                "radios.set" => Run(id, p, Radios.Set),
                "icon.get" => GetIcon(id, p),
                _ => Error(id, "unknown-method", $"Método desconhecido: {method}"),
            };
        }
        catch (JsonException)
        {
            return Error(id, "bad-request", "Pedido não é JSON válido");
        }
        catch (HelperException ex)
        {
            return Error(id, ex.Code, ex.Message);
        }
        catch (Exception ex)
        {
            return Error(id, "failed", ex.Message);
        }
    }

    /// <summary>Executa uma ação com parâmetros e responde null.</summary>
    private static string Run(long? id, JsonElement p, Action<JsonElement> action)
    {
        if (p.ValueKind != JsonValueKind.Object) return Error(id, "bad-request", "Faltam os parâmetros");
        action(p);
        return Respond(id, w => w.WriteNullValue());
    }

    private static string GetIcon(long? id, JsonElement p)
    {
        if (p.ValueKind != JsonValueKind.Object) return Error(id, "bad-request", "Faltam os parâmetros");
        var (size, data) = Icons.Get(p);
        return Respond(id, w =>
        {
            w.WriteStartObject();
            w.WriteNumber("size", size);
            w.WriteBase64String("data", data);
            w.WriteEndObject();
        });
    }

    private static string Respond(long? id, Action<Utf8JsonWriter> writeResult)
    {
        return Write(w =>
        {
            WriteId(w, id);
            w.WritePropertyName("result");
            writeResult(w);
        });
    }

    private static string Error(long? id, string code, string message)
    {
        return Write(w =>
        {
            WriteId(w, id);
            w.WriteStartObject("error");
            w.WriteString("code", code);
            w.WriteString("message", message);
            w.WriteEndObject();
        });
    }

    private static void WriteId(Utf8JsonWriter w, long? id)
    {
        if (id is long value) w.WriteNumber("id", value);
        else w.WriteNull("id");
    }

    private static string Write(Action<Utf8JsonWriter> body)
    {
        using var stream = new MemoryStream();
        using (var w = new Utf8JsonWriter(stream))
        {
            w.WriteStartObject();
            body(w);
            w.WriteEndObject();
        }
        return Encoding.UTF8.GetString(stream.ToArray());
    }
}
