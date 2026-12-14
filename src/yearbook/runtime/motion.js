// 书页、轨道和纸上的树影共用一个动效偏好。用户手动切换之后仍会跟随系统更新。
export function motionControl(button, t, signal, change) {
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  function apply(still) {
    document.body.toggleAttribute('data-still',still);
    for(const a of document.querySelector('#light').getAnimations({subtree:true})){
      if(still)a.pause();else a.play();
    }
    const label=still?t('开启动画','Play motion'):t('暂停动画','Pause motion');
    button.setAttribute('aria-label',label);
    button.querySelector('path').setAttribute('d',still?'M6 4v16l13-8Z':'M8 5v14m8-14v14');
    change(still);
  }
  button.addEventListener('click',()=>apply(!document.body.hasAttribute('data-still')),{signal});
  preference.addEventListener('change',()=>apply(preference.matches),{signal});
  apply(preference.matches);
}

// 连续慢帧才降低星环的像素密度，避免一次预热或前后台切换造成误判。
export function frameBudget() {
  let slow=0, stalled=0, reduced=false;
  return {
    sample(dt){
      if(reduced)return false;
      slow=dt>34&&dt<250?slow+1:0;
      // 软件渲染可能连续几帧都超过 250 毫秒。单次恢复前台的长间隔仍然忽略。
      stalled=dt>=250?stalled+1:0;
      if(slow<12&&stalled<3)return false;
      reduced=true;
      return true;
    },
    get reduced(){return reduced},
  };
}
