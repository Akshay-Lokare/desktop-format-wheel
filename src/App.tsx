import { Wheel } from "./components/Wheel/Wheel";
import { useWheelSession } from "./hooks/useWheelSession";

function App() {
  const session = useWheelSession();
  return (
    <Wheel
      slices={session.slices}
      hovered={session.hovered}
      idleLabel={session.idleLabel}
      openKey={session.openKey}
      busy={session.busy}
    />
  );
}

export default App;
