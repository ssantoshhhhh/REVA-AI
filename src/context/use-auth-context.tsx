import React,{Children, useState} from "react";

type InitialValuesProps={
  currentStep:number
  setCurrentStep:React.Dispatch<React.SetStateAction<number>> 
}

const initialValues:InitialValuesProps={
  currentStep:0,
  setCurrentStep:()=>undefined
}

const AuthContext = React.createContext<InitialValuesProps>(initialValues)

const { Provider } = AuthContext

export const AuthContextProvider=({
  Children,
}:{
  Children:React.ReactNode
})=>{
  const [currentStep,setCurrentStep]=useState<number>(initialValues.currentStep)
  const value= {currentStep,setCurrentStep}
  return(
    <Provider value={value}>
      {Children}
    </Provider>
  )
}

export const useAuthContextHook=()=>{
  const state = React.useContext(AuthContext)
  return state
}