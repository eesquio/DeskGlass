using System.Diagnostics;
using System.Net.NetworkInformation;
using System.Text.Json;

namespace DeskGlass.Helper;

/// <summary>Leituras do sistema. Só consulta contadores: não grava nada nem usa a rede.</summary>
public static class SystemInfo
{
    /// <summary>
    /// Unidades locais prontas (fixas e removíveis). Unidades de rede ficam de fora: consultar um
    /// servidor que sumiu pode travar por muitos segundos.
    /// </summary>
    public static void WriteDrives(Utf8JsonWriter w)
    {
        w.WriteStartArray();
        foreach (var drive in DriveInfo.GetDrives())
        {
            var kind = drive.DriveType switch
            {
                DriveType.Fixed => "fixed",
                DriveType.Removable => "removable",
                _ => null,
            };
            if (kind is null) continue;
            try
            {
                if (!drive.IsReady) continue;
                w.WriteStartObject();
                w.WriteString("name", drive.Name);
                w.WriteString("label", drive.VolumeLabel);
                w.WriteString("kind", kind);
                w.WriteNumber("totalBytes", drive.TotalSize);
                w.WriteNumber("freeBytes", drive.AvailableFreeSpace);
                w.WriteEndObject();
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
        w.WriteEndArray();
    }

    /// <summary>Contadores de bytes de cada interface, com o instante da leitura (ms, monotônico).</summary>
    public static void WriteNetSample(Utf8JsonWriter w)
    {
        w.WriteStartObject();
        w.WriteNumber("at", Stopwatch.GetTimestamp() * 1000.0 / Stopwatch.Frequency);
        w.WriteStartArray("interfaces");
        foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
        {
            try
            {
                var up = nic.OperationalStatus == OperationalStatus.Up;
                var stats = nic.GetIPStatistics();
                w.WriteStartObject();
                w.WriteString("id", nic.Id);
                w.WriteString("name", nic.Name);
                w.WriteString("description", nic.Description);
                w.WriteString("kind", Kind(nic.NetworkInterfaceType));
                w.WriteBoolean("up", up);
                w.WriteBoolean("hasGateway", up && nic.GetIPProperties().GatewayAddresses.Count > 0);
                w.WriteNumber("rxBytes", stats.BytesReceived);
                w.WriteNumber("txBytes", stats.BytesSent);
                w.WriteEndObject();
            }
            catch (NetworkInformationException) { }
        }
        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static string Kind(NetworkInterfaceType type) => type switch
    {
        NetworkInterfaceType.Loopback => "loopback",
        NetworkInterfaceType.Tunnel => "tunnel",
        NetworkInterfaceType.Wireless80211 => "wifi",
        NetworkInterfaceType.Ethernet or NetworkInterfaceType.Ethernet3Megabit
            or NetworkInterfaceType.FastEthernetT or NetworkInterfaceType.FastEthernetFx
            or NetworkInterfaceType.GigabitEthernet => "ethernet",
        NetworkInterfaceType.Ppp or NetworkInterfaceType.Wwanpp or NetworkInterfaceType.Wwanpp2 => "mobile",
        _ => "other",
    };
}
