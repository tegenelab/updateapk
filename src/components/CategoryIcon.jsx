import React from 'react';
import * as Lucide from 'lucide-react';

export const CategoryIcon = ({ name, className = "w-4 h-4", ...props }) => {
  const IconComponent = Lucide[name] || Lucide.HelpCircle;
  return <IconComponent className={className} {...props} />;
};

export default CategoryIcon;
