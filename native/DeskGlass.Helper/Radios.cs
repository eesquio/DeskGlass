using System.Text.Json;
using Microsoft.Win32;
using Windows.Devices.Radios;

namespace DeskGlass.Helper;

/// <summary>
/// Wi-Fi e Bluetooth pela API pública Windows.Devices.Radios (não pede administrador). O modo
/// avião não tem API pública: só lemos o estado, e o app abre a página do Windows para trocar.
/// </summary>
public static class Radios
{
    private const string AirplaneKey =
        @"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Control\RadioManagement\SystemRadioState";

    private static string? KindOf(Radio radio) => radio.Kind switch
    {
        RadioKind.WiFi => "wifi",
        RadioKind.Bluetooth => "bluetooth",
        _ => null,
    };

    private static IReadOnlyList<Radio> All() => Radio.GetRadiosAsync().AsTask().GetAwaiter().GetResult();

    public static void WriteState(Utf8JsonWriter w)
    {
        var radios = All();
        w.WriteStartObject();
        w.WriteStartArray("radios");
        foreach (var radio in radios)
        {
            if (KindOf(radio) is not string kind) continue;
            w.WriteStartObject();
            w.WriteString("kind", kind);
            w.WriteString("name", radio.Name);
            w.WriteString("state", radio.State switch
            {
                RadioState.On => "on",
                RadioState.Off => "off",
                RadioState.Disabled => "disabled",
                _ => "unknown",
            });
            w.WriteEndObject();
        }
        w.WriteEndArray();
        if (Registry.GetValue(AirplaneKey, "", null) is int value) w.WriteBoolean("airplane", value == 1);
        else w.WriteNull("airplane");
        w.WriteEndObject();
    }

    public static void Set(JsonElement p)
    {
        var kind = p.GetProperty("kind").GetString();
        var wanted = p.GetProperty("on").GetBoolean() ? RadioState.On : RadioState.Off;
        Check(Radio.RequestAccessAsync().AsTask().GetAwaiter().GetResult());
        var matches = All().Where(r => KindOf(r) == kind).ToList();
        if (matches.Count == 0) throw new HelperException("not-found", "Rádio não encontrado");
        foreach (var radio in matches) Check(radio.SetStateAsync(wanted).AsTask().GetAwaiter().GetResult());
    }

    private static void Check(RadioAccessStatus status)
    {
        if (status != RadioAccessStatus.Allowed)
            throw new HelperException("denied", $"O Windows não permitiu ({status})");
    }
}
