"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";

interface PanelTransitionProps {
  children: React.ReactNode;
  panelKey: string;
  className?: string;
}

export function PanelTransition({
  children,
  panelKey,
  className = "",
}: PanelTransitionProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={panelKey}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

interface KanbanCardMotionProps {
  children: React.ReactNode;
  cardKey: string;
  onClick?: () => void;
  className?: string;
}

export function KanbanCardMotion({
  children,
  cardKey,
  onClick,
  className = "",
}: KanbanCardMotionProps) {
  return (
    <motion.div
      key={cardKey}
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -2 }}
      transition={{
        layout: { type: "spring", stiffness: 420, damping: 32 },
        opacity: { duration: 0.16 },
      }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface PresencePillMotionProps {
  children: React.ReactNode;
  presenceKey: string;
  className?: string;
}

export function PresencePillMotion({
  children,
  presenceKey,
  className = "",
}: PresencePillMotionProps) {
  return (
    <motion.div
      key={presenceKey}
      layout
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={{ duration: 0.18 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}