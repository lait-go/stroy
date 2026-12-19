import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, BriefcaseBusiness, CheckCircle2, ClipboardList, HardHat, MapPin, Package, Phone, Plus, Search, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import './style.css';

type Product = { id:number; name:string; category:string; price:number; unit:string; stock:number; phone:string };
type Listing = { id:number; type:'order'|'vacancy'; title:string; description:string; category:string; city:string; budget:number|null; phone:string };
type Tab = 'home'|'listings'|'shop'|'safe';

const API = 'http://localhost:8080/api';

async function api<T>(path:string, options?:RequestInit):Promise<T>{
  const res = await fetch(API + path, options);
  if (!res.ok) throw new Error(await res.text() || 'Ошибка API');
  return res.json();
}

function App(){
  const [tab,setTab] = useState<Tab>('home');
  const [products,setProducts] = useState<Product[]>([]);
  const [listings,setListings] = useState<Listing[]>([]);
  const [search,setSearch] = useState('');
  const [listingFilter,setListingFilter] = useState('Все');
  const [productFilter,setProductFilter] = useState('Все');
  const [modal,setModal] = useState<'product'|'listing'|'login'|'contact'|null>(null);
  const [contact,setContact] = useState<{title:string; phone:string; text:string}>({title:'Контакт',phone:'',text:''});
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');

  const load = async()=>{
    setLoading(true); setError('');
    try { const [p,l] = await Promise.all([api<Product[]>('/products'),api<Listing[]>('/listings')]); setProducts(p); setListings(l); }
    catch(e){ setError(e instanceof Error ? e.message : 'Не удалось загрузить данные'); }
    finally { setLoading(false); }
  };
  useEffect(()=>{load()},[]);

  const openContact = async (kind:'listing'|'product', id:number, title:string, text:string)=>{
    try {
      const data = await api<{phone:string}>(`/${kind === 'listing' ? 'listings' : 'products'}/${id}/contact`);
      setContact({title,phone:data.phone,text}); setModal('contact');
    } catch(e){ setError(e instanceof Error ? e.message : 'Не удалось получить контакт'); }
  };

  const filteredListings = useMemo(()=>listings.filter(x=>{
    const hay = `${x.title} ${x.description} ${x.category} ${x.city}`.toLowerCase();
    const searchOk = hay.includes(search.toLowerCase());
    const typeOk = listingFilter==='Все' || (listingFilter==='Заказы' && x.type==='order') || (listingFilter==='Вакансии' && x.type==='vacancy') || x.category===listingFilter;
    return searchOk && typeOk;
  }),[listings,search,listingFilter]);

  const filteredProducts = useMemo(()=>products.filter(x=>{
    const hay = `${x.name} ${x.category}`.toLowerCase();
    return hay.includes(search.toLowerCase()) && (productFilter==='Все' || x.category===productFilter);
  }),[products,search,productFilter]);

  const addProduct = async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault(); const f=new FormData(e.currentTarget);
    try { await api<Product>('/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.get('name'),category:f.get('category'),price:Number(f.get('price')),unit:f.get('unit'),stock:Number(f.get('stock')),phone:f.get('phone')})}); setModal(null); await load(); }
    catch(err){setError(err instanceof Error?err.message:'Ошибка сохранения');}
  };

  const addListing = async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault(); const f=new FormData(e.currentTarget);
    try { await api<Listing>('/listings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:f.get('type'),title:f.get('title'),description:f.get('description'),category:f.get('category'),city:f.get('city'),budget:f.get('budget')?Number(f.get('budget')):null,phone:f.get('phone')})}); setModal(null); await load(); }
    catch(err){setError(err instanceof Error?err.message:'Ошибка публикации');}
  };

  const go = (next:Tab)=>{setTab(next);setSearch('');setListingFilter('Все');setProductFilter('Все');window.scrollTo({top:0,behavior:'smooth'});};

  return <div className="app">
    <header>
      <button className="logo" onClick={()=>go('home')}><div className="mark">СБ</div><div><b>Строительная биржа</b><span>от крана до дома</span></div></button>
      <nav>{[['home','Главная'],['listings','Заказы и вакансии'],['shop','Материалы'],['safe','Безопасная сделка']].map(([k,v])=><button className={tab===k?'active':''} onClick={()=>go(k as Tab)} key={k}>{v}</button>)}</nav>
      <button className="login" onClick={()=>setModal('login')}>Войти</button>
    </header>

    {error && <div className="errorBar">{error}<button onClick={()=>setError('')}><X size={16}/></button></div>}
    {loading && <div className="loading">Загрузка данных из PostgreSQL…</div>}

    {tab==='home' && <>
      <section className="hero"><div><div className="eyebrow">СТРОИТЕЛЬСТВО В ОДНОМ МЕСТЕ</div><h1>Найдите мастера.<br/><em>Постройте без лишних рисков.</em></h1><p>Заказы, исполнители, строительные материалы и безопасные сделки — на одной платформе.</p><div className="heroBtns"><button className="primary" onClick={()=>go('listings')}>Найти исполнителя <ArrowRight size={18}/></button><button className="secondary" onClick={()=>{go('listings');setModal('listing')}}>Разместить заказ <Plus size={18}/></button></div></div><div className="heroCard"><ShieldCheck size={38}/><h3>Безопасная сделка</h3><p>Деньги резервируются на платформе и передаются исполнителю после объективной оценки выполненной работы.</p><div className="flow"><span>Заказ</span><i>→</i><span>Смета</span><i>→</i><span>Работа</span><i>→</i><span>Проверка</span></div></div></section>
      <section className="stats"><div><b>{products.length}</b><span>товаров в каталоге</span></div><div><b>{listings.filter(x=>x.type==='order').length}</b><span>заказов</span></div><div><b>{listings.filter(x=>x.type==='vacancy').length}</b><span>вакансий</span></div><div><b>1</b><span>платформа для стройки</span></div></section>
      <section className="features"><Feature icon={<HardHat/>} title="Исполнители" text="Мастера и бригады могут находить работу и получать заказы."/><Feature icon={<ClipboardList/>} title="Заказы" text="От ремонта крана до строительства частного дома под ключ."/><Feature icon={<ShoppingCart/>} title="Материалы" text="Каталог строительных товаров с ценами и контактами продавцов."/><Feature icon={<ShieldCheck/>} title="Гарантия" text="Безопасная сделка — дополнительная услуга платформы."/></section>
    </>}

    {tab==='listings' && <section className="page"><div className="pageHead"><div><div className="eyebrow">ПОИСК РАБОТЫ И ИСПОЛНИТЕЛЯ</div><h2>Заказы и вакансии</h2><p>Заказчик размещает задачу, исполнитель ищет работу — оба сценария работают одновременно.</p></div><button className="primary" onClick={()=>setModal('listing')}><Plus size={18}/> Добавить</button></div><SearchBox value={search} onChange={setSearch} placeholder="Например: электрик, фундамент, плитка…"/><div className="chips">{['Все','Заказы','Вакансии','Электрика','Отделка','Строительство','Кладка'].map(x=><button className={listingFilter===x?'selected':''} onClick={()=>setListingFilter(x)} key={x}>{x}</button>)}</div><div className="cards">{filteredListings.map(x=><article className="listing" key={x.id}><div className="tag">{x.type==='order'?'ЗАКАЗ':'ВАКАНСИЯ'}</div><h3>{x.title}</h3><p>{x.description}</p><div className="meta"><span><MapPin size={15}/>{x.city}</span><span>{x.category}</span>{x.budget!==null&&<b>{x.budget.toLocaleString('ru-RU')} ₽</b>}</div><button className="outline" onClick={()=>openContact('listing',x.id,x.title,x.type==='vacancy'?'Свяжитесь с работодателем по указанному номеру.':'Свяжитесь с заказчиком по указанному номеру.')}>{x.type==='vacancy'?'Откликнуться':'Связаться с заказчиком'} <Phone size={16}/></button></article>)}</div>{filteredListings.length===0&&<Empty text="По вашему запросу ничего не найдено"/>}</section>}

    {tab==='shop' && <section className="page"><div className="pageHead"><div><div className="eyebrow">СТРОИТЕЛЬНЫЕ МАТЕРИАЛЫ</div><h2>Материалы</h2><p>На старте — агрегатор товаров. Магазин может добавлять товары вручную или подключать 1С.</p></div><button className="primary" onClick={()=>setModal('product')}><Plus size={18}/> Добавить товар</button></div><SearchBox value={search} onChange={setSearch} placeholder="Найти краску, металл, доску…"/><div className="chips">{['Все',...Array.from(new Set(products.map(x=>x.category))).slice(0,7)].map(x=><button className={productFilter===x?'selected':''} onClick={()=>setProductFilter(x)} key={x}>{x}</button>)}</div><div className="shopGrid">{filteredProducts.map(p=><article className="product" key={p.id}><div className="productIcon"><Package/></div><small>{p.category}</small><h3>{p.name}</h3><b>{p.price.toLocaleString('ru-RU')} ₽ <small>/ {p.unit}</small></b><span className="stock">В наличии: {p.stock}</span><button className="outline" onClick={()=>openContact('product',p.id,p.name,'Контакт продавца товара.')}>Связаться с продавцом <Phone size={15}/></button></article>)}</div>{filteredProducts.length===0&&<Empty text="Товаров не найдено"/>}</section>}

    {tab==='safe' && <section className="safePage"><div className="safeHero"><ShieldCheck size={58}/><div><div className="eyebrow">ДОПОЛНИТЕЛЬНАЯ УСЛУГА</div><h2>Безопасная сделка</h2><p>Заказчик и исполнитель могут выбрать обычную работу напрямую или провести сделку через платформу.</p></div></div><div className="safeSteps"><Step n="01" title="Составляем смету" text="Фиксируем перечень работ, стоимость, сроки и критерии приёмки."/><Step n="02" title="Оплата на платформу" text="Заказчик оплачивает согласованную сумму. Платформа удерживает комиссию."/><Step n="03" title="Выполнение" text="Исполнитель выполняет работу по согласованным условиям."/><Step n="04" title="Оценка" text="Наш оценщик проверяет результат по объективным критериям договора."/><Step n="05" title="Расчёт" text="После подтверждения выполнения деньги передаются исполнителю."/></div><div className="fair"><ShieldCheck/><div><b>Наша задача — быть справедливым посредником</b><p>Заказчик получает работу по договорённым условиям, исполнитель — гарантированный расчёт.</p></div></div></section>}

    {modal==='product'&&<Modal title="Добавить товар" close={()=>setModal(null)}><form onSubmit={addProduct}><Input name="name" label="Название"/><Input name="category" label="Категория"/><div className="two"><Input name="price" label="Цена, ₽" type="number"/><Input name="stock" label="Остаток" type="number"/></div><div className="two"><Input name="unit" label="Единица" value="шт."/><Input name="phone" label="Телефон продавца"/></div><button className="primary full">Сохранить товар</button></form></Modal>}
    {modal==='listing'&&<Modal title="Разместить заказ / вакансию" close={()=>setModal(null)}><form onSubmit={addListing}><label>Тип<select name="type"><option value="order">Заказ</option><option value="vacancy">Вакансия</option></select></label><Input name="title" label="Заголовок"/><label>Описание<textarea name="description" required placeholder="Что нужно сделать, какие условия и требования?"/></label><div className="two"><Input name="category" label="Категория"/><Input name="city" label="Город" value="Назрань"/></div><div className="two"><Input name="budget" label="Бюджет, ₽" type="number"/><Input name="phone" label="Телефон"/></div><button className="primary full">Опубликовать</button></form></Modal>}
    {modal==='login'&&<Modal title="Личный кабинет" close={()=>setModal(null)}><div className="loginDemo"><CheckCircle2/><h3>Демо-режим презентации</h3><p>Регистрация и авторизация подключаются следующим этапом. Сейчас все основные сценарии уже работают через Go API и PostgreSQL.</p><button className="primary full" onClick={()=>setModal(null)}>Понятно</button></div></Modal>}
    {modal==='contact'&&<Modal title={contact.title} close={()=>setModal(null)}><div className="contactBox"><Phone size={28}/><p>{contact.text}</p><a href={`tel:${contact.phone.replace(/[^+\d]/g,'')}`}>{contact.phone}</a><small>Контакт получен через API из PostgreSQL</small><button className="primary full" onClick={()=>setModal(null)}>Закрыть</button></div></Modal>}
  </div>
}

function Feature({icon,title,text}:{icon:React.ReactNode;title:string;text:string}){return <div className="feature">{icon}<h3>{title}</h3><p>{text}</p></div>}
function Step({n,title,text}:{n:string;title:string;text:string}){return <div className="step"><b>{n}</b><div><h3>{title}</h3><p>{text}</p></div></div>}
function SearchBox({value,onChange,placeholder}:{value:string;onChange:(v:string)=>void;placeholder:string}){return <div className="search"><Search size={19}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>{value&&<button onClick={()=>onChange('')}><X size={16}/></button>}</div>}
function Input({name,label,type='text',value}:{name:string;label:string;type?:string;value?:string}){return <label>{label}<input name={name} type={type} defaultValue={value} required/></label>}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><button className="close" onClick={close}><X size={20}/></button><h2>{title}</h2>{children}</div></div>}
function Empty({text}:{text:string}){return <div className="empty"><BriefcaseBusiness size={30}/><b>{text}</b><span>Попробуйте изменить запрос.</span></div>}

createRoot(document.getElementById('root')!).render(<App/>);
