using System.Text;
using DeskGlass.Helper;

// Entrada e saída em UTF-8 (nomes de rede e rótulos de disco têm acentos).
Console.InputEncoding = new UTF8Encoding(false);
var stdout = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true };
var writeLock = new object();

void Send(string line)
{
    lock (writeLock) stdout.Write(line + "\n");
}

// Cada pedido roda à parte: uma unidade lenta não atrasa a leitura da rede.
var running = new List<Task>();
string? line;
while ((line = Console.In.ReadLine()) != null)
{
    if (string.IsNullOrWhiteSpace(line)) continue;
    var request = line;
    running.Add(Task.Run(() => Send(Protocol.Handle(request))));
    running.RemoveAll(t => t.IsCompleted);
}

// stdin fechou: o app saiu (ou caiu). Termina o que está em andamento e encerra.
Task.WaitAll(running.ToArray(), TimeSpan.FromSeconds(2));
