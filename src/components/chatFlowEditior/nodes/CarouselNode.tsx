import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image,
  GalleryHorizontal,
  Reply,
} from "lucide-react";
import { useState } from "react";
import { Handle, Position } from "reactflow";
import type { TAppNodeData } from "../types/types";
import NodeHeader from "./NodeHeader";

type TCarouselNodeProps = {
  id: string;
  data: TAppNodeData;
};

const CARD_WIDTH = 260;
const GAP = 12;

const CarouselNode = ({ data }: TCarouselNodeProps) => {
  const payload = data?.type === "carousel" ? data?.payload : null;

  const cards = payload?.interactive?.action?.cards || [];
  const [index, setIndex] = useState(0);
  const maxIndex = Math.max(0, cards.length - 1);

  const handlePrev = () => {
    setIndex((prev) => Math.max(prev - 1, 0));
  };

  const handleNext = () => {
    setIndex((prev) => Math.min(prev + 1, maxIndex));
  };

  return (
    <motion.div
      className="w-90 bg-[var(--ky-bg-surface-sunken)] rounded-xl shadow-lg border overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* HEADER */}
      <NodeHeader
        title="Carousel"
        subtitle="Cards to swipe through"
        className="bg-indigo-500"
        icon={<GalleryHorizontal />}
      />

      <div className="p-2 space-y-2">
        {/* BODY TEXT */}
        {payload?.interactive?.body?.text && (
          <pre className="font-sans text-sm text-[var(--ky-text)] whitespace-pre-wrap px-3 bg-[var(--ky-bg-surface)] rounded-xl font-medium shadow-xs p-2">
            {payload.interactive.body.text}
          </pre>
        )}

        {/* SLIDER */}
        <div className="relative">
          {/* LEFT BUTTON */}
          <button
            onClick={handlePrev}
            disabled={index === 0}
            className={`absolute left-1 top-1/2 -translate-y-1/2 z-10 p-1 rounded-full bg-[var(--ky-bg-surface)] shadow 
          ${index === 0 ? "opacity-30 cursor-not-allowed" : ""}`}
          >
            <ChevronLeft size={16} />
          </button>

          {/* RIGHT BUTTON */}
          <button
            onClick={handleNext}
            disabled={index === maxIndex}
            className={`absolute right-1 top-1/2 -translate-y-1/2 z-10 p-1 rounded-full bg-[var(--ky-bg-surface)] shadow 
          ${index === maxIndex ? "opacity-30 cursor-not-allowed" : ""}`}
          >
            <ChevronRight size={16} />
          </button>

          {/* VIEWPORT */}
          <div className="overflow-hidden">
            <motion.div
              className="flex gap-2"
              animate={{
                x: -(CARD_WIDTH + GAP) * index,
              }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            >
              {cards?.length > 0 &&
                cards.map((card, i) => {
                  const header =
                    card.header?.type === "image"
                      ? card.header?.image?.link
                      : card.header?.video?.link;

                  const isUrlButton =
                    card.action && "parameters" in card.action
                      ? card.action
                      : null;

                  return (
                    <div
                      key={i}
                      className="min-w-75 bg-[var(--ky-bg-surface)] rounded-xl border shadow-sm overflow-hidden flex flex-col"
                    >
                      {/* IMAGE / VIDEO */}
                      {header ? (
                        <div className="w-full h-40 object-cover rounded-t-xl">
                          {card.header.type === "image" ? (
                            <img
                              src={header}
                              className="w-full h-40 object-cover rounded-t-xl"
                            />
                          ) : (
                            <video
                              src={header}
                              className="w-full h-40 object-cover rounded-t-xl"
                              controls
                            />
                          )}
                        </div>
                      ) : (
                        <div className="w-full h-40 flex justify-center items-center object-cover rounded-t-xl text-[var(--ky-text-secondary)]">
                          <Image size={60} />
                        </div>
                      )}

                      {/* CONTENT */}
                      <div className="p-2 flex flex-col justify-between flex-1">
                        {/* BODY */}
                        <pre className="font-sans text-sm text-[var(--ky-text)] whitespace-pre-wrap">
                          {card.body?.text}
                        </pre>

                        {/* ACTION */}
                        <div className="mt-3 border-t border-[var(--ky-border-strong)] pt-2">
                          {/* URL BUTTON */}
                          {isUrlButton && (
                            <Button className="actions-btn w-full">
                              <ExternalLink />
                              {isUrlButton?.parameters?.display_text}
                            </Button>
                          )}

                          {/* QUICK REPLY BUTTONS */}
                          <div className="space-y-2">
                            {!isUrlButton &&
                              "buttons" in card.action &&
                              card.action.buttons.map((btn) => {
                                const btnData =
                                  btn?.type === "quick_reply"
                                    ? btn?.quick_reply
                                    : null;
                                return (
                                  <div
                                    key={btnData?.id}
                                    // className="flex justify-between items-center gap-2 text-blue-600 text-sm"
                                    className="relative text-blue-600 text-sm"
                                  >
                                    <Button className="actions-btn w-full">
                                      <Reply /> {btnData?.title}
                                    </Button>

                                    <Handle
                                      id={btnData?.id}
                                      type="source"
                                      position={Position.Right}
                                      className="bg-indigo-500! size-3! right-2!"
                                    />
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </motion.div>
          </div>
        </div>
      </div>

      {/* HANDLES */}
      <Handle
        type="target"
        position={Position.Left}
        className="bg-slate-600! size-3!"
      />

      {"parameters" in cards[0].action && (
        <Handle
          type="source"
          position={Position.Right}
          className="bg-orange-500! size-3! -right-2!"
        />
      )}
    </motion.div>
  );
};

export default CarouselNode;
