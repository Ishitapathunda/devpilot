export default function DiffViewer({ diff }: { diff: string }) {
  const lines = diff.split("\n");

  return (
    <pre className="overflow-x-auto rounded border border-neutral-800 bg-neutral-950 p-3 text-xs leading-relaxed">
      {lines.map((line, i) => {
        let className = "text-neutral-400";
        if (line.startsWith("+") && !line.startsWith("+++")) className = "text-green-400";
        else if (line.startsWith("-") && !line.startsWith("---")) className = "text-red-400";
        else if (line.startsWith("@@")) className = "text-blue-400";
        else if (line.startsWith("+++") || line.startsWith("---")) className = "text-neutral-500";

        return (
          <div key={i} className={className}>
            {line || " "}
          </div>
        );
      })}
    </pre>
  );
}
