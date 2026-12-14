// 预热与入场分开。倒着读仍复用同一幅作品，只有离开整份年册才释放共享资源。
export function createScene(make) {
  let current, active=false, disposed=false;
  function prepare() {
    if(disposed)return;
    return current??=make();
  }
  function enter() {
    const scene=prepare();
    if(scene&&!active){
      active=true;
      scene.enter?.();
    }
    return scene;
  }
  function leave() {
    if(!active)return;
    active=false;
    current.leave?.();
  }
  function dispose() {
    if(disposed)return;
    disposed=true;
    leave();
    current?.dispose?.();
    current=undefined;
  }
  return {
    prepare, enter, leave, dispose,
    get current(){return current},
    render(...args){enter()?.draw(...args)},
  };
}

// 只有作品区间增长，其余段落的滚动距离与作品数量无关。顺、逆变换共用边界。
export function journey(momentCount, workCount) {
  const start=.675, end=.771, span=end-start;
  const length=4.8+momentCount*.92, extra=workCount*1.36, total=length+extra;
  const stretch=p=>(length*p+extra*Math.max(0,Math.min(1,(p-start)/span)))/total;
  function position(scroll) {
    const q=scroll*total;
    return q<start*length?q/length:q>end*length+extra?(q-extra)/length:
      start+span*(q-start*length)/(span*length+extra);
  }
  const beats=Array.from({length:momentCount},(_,i)=>.19+.461*i/Math.max(1,momentCount-1));
  const limits=beats.slice(1).map((v,i)=>(v+beats[i])/2);
  const works=Array.from({length:workCount},(_,i)=>stretch(start+span*(i+.5)/workCount));
  const prompts=[...beats.map(stretch),...works,stretch(.897),1];
  return {start,span,total,limits,prompts,stretch,position};
}
