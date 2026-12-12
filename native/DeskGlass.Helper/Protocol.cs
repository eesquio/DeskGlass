using System.Text;
using System.Text.Json;

namespace DeskGlass.Helper;

/// <summary>
/// Protocolo: pedido {"id":1,"method":"drives.list"} → resposta {"id":1,"result":…} ou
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
            return method switch
            {
                "ping" => Respond(id, w => { w.WriteStartObject(); w.WriteString("version", Version); w.WriteEndObject(); }),
                "drives.list" => Respond(id, SystemInfo.WriteDrives),
                "net.sample" => Respond(id, SystemInfo.WriteNetSample),
                _ => Error(id, "unknown-method", $"Método desconhecido: {method}"),
            };
        }
        catch (JsonException)
        {
            return Error(id, "bad-request", "Pedido não é JSON válido");
        }
        catch (Exception ex)
        {
            return Error(id, "failed", ex.Message);
        }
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
