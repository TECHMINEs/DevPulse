import { motion } from 'framer-motion';
import { Telescope } from 'lucide-react';

const EmptyState = ({ 
  title = "Nothing to see here", 
  description = "No data found for this section yet.",
  icon: Icon = Telescope,
  action = null
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center p-12 glass-card text-center border-dashed"
    >
      <Icon size={40} strokeWidth={1.5} className="mb-4 text-primary-500 animate-float" aria-hidden="true" />
      <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
      <p className="text-surface-400 max-w-sm mb-6">{description}</p>
      {action && (
        <button 
          onClick={action.onClick}
          className="btn-secondary text-sm"
        >
          {action.label}
        </button>
      )}
    </motion.div>
  );
};

export default EmptyState;
