// Runs the scanner over the laptop's test photos and sends the answers back. Started with EXPO_PUBLIC_BENCH=1
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { loadScanner, scan } from '../scan/scanner';

const LAPTOP = 'http://localhost:4180';

async function run(show: (line: string) => void) {
  const send = (path: string, body: BodyInit) => fetch(LAPTOP + path, { method: 'POST', body });
  try {
    let started = Date.now();
    await loadScanner();
    const load = Date.now() - started;
    show(`Models ready in ${load} ms`);
    const files: string[] = await (await fetch(`${LAPTOP}/list`)).json();
    const results = [];
    for (const file of files) {
      started = Date.now();
      const { cutout, ...found } = await scan(`${LAPTOP}/photo/${encodeURIComponent(file)}`);
      const ms = Date.now() - started;
      results.push({ file, ms, ...found, size: cutout?.length });
      if (cutout) await send(`/cutout/${encodeURIComponent(file)}`, cutout);
      show(`${results.length}/${files.length}  ${file}  ${found.kinds[0]}  ${found.colours[0]}  ${ms} ms`);
    }
    await send('/done', JSON.stringify({ load, results }));
    show('All done');
  } catch (error) {
    const text = error instanceof Error ? `${error.message}\n${error.stack}` : String(error);
    show(text);
    await send('/failed', text).catch(() => {});
  }
}

export default function Bench() {
  const [lines, setLines] = useState(['Loading the models']);
  useEffect(() => void run((line) => setLines((old) => [line, ...old])), []);
  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
      {lines.map((line, i) => <Text key={i}>{line}</Text>)}
    </ScrollView>
  );
}
