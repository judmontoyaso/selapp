import Link from "next/link";
import Image from "next/image";

export const slogan = "Tu fe continúa después del amén.";

export function LogoMark({className="w-8 h-8"}:{className?:string}){
  return <Image alt="Selapp" src="/vuelo/paloma.svg" width={100} height={100} className={className}/>;
}

interface LogoProps {
  size?:number;
  withWordmark?:boolean;
  href?:string|null;
  className?:string;
}

export default function Logo({size=34,withWordmark=true,href="/",className=""}:LogoProps) {
  const w = withWordmark ? Math.round(size*3) : size;
  const h = withWordmark ? Math.round(w*169/666) : size;
  const graphic=<span className="inline-grid align-middle shrink-0" role="img" aria-label="Selapp" style={{width:w,height:h}}>
    <Image src={withWordmark?"/vuelo/claro.svg":"/vuelo/paloma.svg"} width={w} height={h} alt="" className="w-full dark:hidden" priority/>
    <Image src={withWordmark?"/vuelo/oscuro.svg":"/vuelo/paloma-dorada.svg"} width={w} height={h} alt="" className="w-full hidden dark:block" priority/>
  </span>;
  return href?<Link href={href} className={`inline-flex items-center ${className}`} aria-label="Selapp — inicio">{graphic}</Link>:<span className={className}>{graphic}</span>;
}
