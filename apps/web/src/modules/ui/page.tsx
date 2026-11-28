import type {ReactNode} from "react";
export function PageContainer({children,className="",...props}:{children:ReactNode;className?:string}&React.ComponentPropsWithoutRef<"main">){
  return <main {...props} className={"page-container "+className}>{children}</main>;
}
export function PageHeader({title,description,action}:{title:string;description?:string;action?:ReactNode}){
  return <header className="page-heading"><div className="min-w-0"><h1>{title}</h1>{description&&<p className="mt-2 text-sm text-slate-600">{description}</p>}</div>{action}</header>;
}
