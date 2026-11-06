import { motion } from 'motion/react';
import { useLocation } from 'react-router-dom';

// Fade + 8px slide on every page change (200 ms). With "reduce motion" on, <MotionConfig
// reducedMotion="user"> removes the slide and keeps only the quick fade.
export default function PageTransition({ children }) {
  const { pathname } = useLocation();
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}
