"use client";

import { useState } from "react";
import { ScannerProvider } from "./scanner-context";
import TopBlock from "./TopBlock";
import ScanBlock from "./ScanBlock";
import ImagesBlock from "./ImagesBlock";

type BlockKind = "scan" | "images";

interface Block {
  id: number;
  kind: BlockKind;
}

let nextBlockId = 1;

export default function Scan() {
  const [blocks, setBlocks] = useState<Block[]>([]);

  function doNewScan() {
    setBlocks((prev) => [{ id: nextBlockId++, kind: "scan" }, ...prev]);
  }

  function doSavedImages() {
    setBlocks((prev) => [{ id: nextBlockId++, kind: "images" }, ...prev]);
  }

  function removeBlock(id: number) {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  }

  return (
    <ScannerProvider>
      <div>
        <TopBlock onNewScan={doNewScan} onSavedImages={doSavedImages} />
        {blocks.map((block) =>
          block.kind === "scan" ? (
            <ScanBlock key={block.id} remove={() => removeBlock(block.id)} />
          ) : (
            <ImagesBlock key={block.id} remove={() => removeBlock(block.id)} />
          ),
        )}
      </div>
    </ScannerProvider>
  );
}
