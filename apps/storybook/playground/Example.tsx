import { useState } from "react";
import { Badge, Button } from "@elide-dev/components";

export default function Example() {
  const [runs, setRuns] = useState<number>(0);

  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
      <Badge variant="supported">Runs · {runs}</Badge>
      <Button onClick={() => setRuns(runs + 1)}>Run tests</Button>
    </div>
  );
}
